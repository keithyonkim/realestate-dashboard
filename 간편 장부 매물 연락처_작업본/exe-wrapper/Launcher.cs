using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;

namespace IntegratedRealEstateOfficeLauncher
{
    internal static class Launcher
    {
        private const string ProductFolderName = "IntegratedRealEstateOfficeData";
        private const string ResourcePrefix = "listingboard.";
        private const string MutexName = "IntegratedRealEstateOfficeLauncher";
        private static string logPath;

        private static readonly string[] AppResourceFiles =
        {
            "index.html",
            "styles.css",
            "config.js",
            "listing-data.js",
            "csv-utils.js",
            "csv-data.js",
            "xlsx-data.js",
            "office-ui-utils.js",
            "database-api.js",
            "dom-elements.js",
            "app-ui.js",
            "search-ui.js",
            "app.js",
            "keepalive.js",
            "consultations.html",
            "consultations.css",
            "consultation-api.js",
            "consultations-ui.js",
            "consultations.js",
            "consultation-data.js",
            "data-management.html",
            "data-management.css",
            "data-management.js",
            "backup-service.js",
            "server-data-utils.js",
            "listing-repository.js",
            "consultation-repository.js",
            "schema.sql",
            "server.js"
        };

        [STAThread]
        private static void Main(string[] args)
        {
            bool createdNew;
            string mutexName = HasArgument(args, "--self-test")
                ? MutexName + "SelfTest"
                : MutexName;

            using (Mutex mutex = new Mutex(true, mutexName, out createdNew))
            {
                if (!createdNew)
                {
                    MessageBox.Show(
                        "간편 부동산 장부가 이미 실행 중입니다.",
                        "간편 부동산 장부",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Information
                    );
                    return;
                }

                Run(args);
            }
        }

        private static void Run(string[] args)
        {
            Process serverProcess = null;

            try
            {
                string executableDirectory = Path.GetDirectoryName(
                    Assembly.GetExecutingAssembly().Location
                );
                string productRoot = Path.Combine(executableDirectory, ProductFolderName);
                string contentRoot = Path.Combine(productRoot, "app");
                string runtimeRoot = Path.Combine(productRoot, "runtime");
                string profileRoot = Path.Combine(productRoot, "browser-profile");
                string nodePath = Path.Combine(runtimeRoot, "node.exe");
                // 백업 폴더는 사용자가 찾기 쉽도록 EXE 바로 옆에 둔다.
                string backupRoot = Path.Combine(executableDirectory, "간편장부_백업");
                logPath = Path.Combine(productRoot, "launcher.log");

                Directory.CreateDirectory(contentRoot);
                Directory.CreateDirectory(runtimeRoot);
                Directory.CreateDirectory(profileRoot);
                Directory.CreateDirectory(backupRoot);
                WriteLog("Launcher started.");

                ExtractAppResources(contentRoot);
                WriteLog("App resources extracted.");
                ExtractInitialDatabase(contentRoot);
                WriteLog("Initial database is ready.");
                ExtractResource("node.exe", nodePath);
                WriteLog("Node runtime extracted.");

                if (HasArgument(args, "--extract-only"))
                {
                    WriteLog("Extract-only completed.");
                    return;
                }

                int port = FindAvailablePort();
                bool lanMode = HasArgument(args, "--lan");
                WriteLog("Starting server on port " + port + ".");
                serverProcess = StartServer(nodePath, contentRoot, port, lanMode, backupRoot);

                if (!WaitForServer(port, serverProcess))
                {
                    throw new InvalidOperationException(
                        "저장 서버를 시작하지 못했습니다. 프로그램을 닫고 다시 실행해 주세요."
                    );
                }

                string appUrl = "http://127.0.0.1:" + port;
                WriteLog("Server is ready.");

                if (HasArgument(args, "--self-test"))
                {
                    WriteLog("Self-test completed.");
                    return;
                }

                if (HasArgument(args, "--server-only"))
                {
                    MessageBox.Show(
                        "저장 서버가 실행 중입니다.\r\n\r\n" +
                        "브라우저에서 아래 주소를 열어 주세요.\r\n" + appUrl +
                        "\r\n\r\n서버를 종료하려면 확인을 누르세요.",
                        "간편 부동산 장부",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Information
                    );
                    return;
                }

                OpenBrowser(appUrl, profileRoot);
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                Application.Run(new TrayApplicationContext(appUrl, profileRoot, serverProcess));
            }
            catch (Exception exception)
            {
                WriteLog("ERROR: " + exception);

                if (HasArgument(args, "--self-test"))
                {
                    Environment.ExitCode = 1;
                    return;
                }

                MessageBox.Show(
                    "간편 부동산 장부를 시작하지 못했습니다.\r\n\r\n" + exception.Message,
                    "간편 부동산 장부",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
            }
            finally
            {
                StopProcess(serverProcess);
                WriteLog("Launcher stopped.");
            }
        }

        private static void WriteLog(string message)
        {
            if (string.IsNullOrEmpty(logPath))
            {
                return;
            }

            try
            {
                File.AppendAllText(
                    logPath,
                    DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + " " + message +
                    Environment.NewLine
                );
            }
            catch
            {
                // Logging must never block app startup.
            }
        }

        private static bool HasArgument(string[] args, string expected)
        {
            foreach (string argument in args)
            {
                if (string.Equals(argument, expected, StringComparison.OrdinalIgnoreCase))
                {
                    return true;
                }
            }

            return false;
        }

        private static int FindAvailablePort()
        {
            for (int port = 4173; port <= 4199; port += 1)
            {
                TcpListener listener = null;

                try
                {
                    listener = new TcpListener(IPAddress.Loopback, port);
                    listener.Start();
                    return port;
                }
                catch (SocketException)
                {
                    // Try the next port when another app is already using this one.
                }
                finally
                {
                    if (listener != null)
                    {
                        listener.Stop();
                    }
                }
            }

            throw new InvalidOperationException(
                "No available local port was found between 4173 and 4199."
            );
        }

        private static Process StartServer(
            string nodePath,
            string contentRoot,
            int port,
            bool lanMode,
            string backupRoot
        )
        {
            ProcessStartInfo startInfo = new ProcessStartInfo();
            startInfo.FileName = nodePath;
            startInfo.Arguments =
                "--no-warnings \"server.js\" " +
                "--host=" + (lanMode ? "0.0.0.0" : "127.0.0.1") + " " +
                "--port=" + port + " " +
                "--auto-shutdown " +
                "--backup-root=\"" + backupRoot + "\"";
            startInfo.WorkingDirectory = contentRoot;
            startInfo.UseShellExecute = false;
            startInfo.CreateNoWindow = true;
            startInfo.WindowStyle = ProcessWindowStyle.Hidden;

            return Process.Start(startInfo);
        }

        private static bool WaitForServer(int port, Process serverProcess)
        {
            string healthUrl = "http://127.0.0.1:" + port + "/api/health";

            for (int attempt = 0; attempt < 60; attempt += 1)
            {
                if (serverProcess == null || serverProcess.HasExited)
                {
                    return false;
                }

                try
                {
                    using (WebClient client = new WebClient())
                    {
                        client.DownloadString(healthUrl);
                        return true;
                    }
                }
                catch (WebException)
                {
                    Thread.Sleep(150);
                }
            }

            return false;
        }

        private static Process OpenBrowser(string appUrl, string profileRoot)
        {
            string browserPath = FindBrowser();

            if (!string.IsNullOrEmpty(browserPath))
            {
                ProcessStartInfo startInfo = new ProcessStartInfo();
                startInfo.FileName = browserPath;
                startInfo.Arguments =
                    "--app=\"" + appUrl + "\" " +
                    "--user-data-dir=\"" + profileRoot + "\" " +
                    "--no-first-run";
                startInfo.UseShellExecute = false;
                return Process.Start(startInfo);
            }

            ProcessStartInfo fallback = new ProcessStartInfo();
            fallback.FileName = appUrl;
            fallback.UseShellExecute = true;
            return Process.Start(fallback);
        }

        // 별도의 실행 관리 창을 띄우지 않고 시스템 트레이 아이콘으로만 동작한다.
        // 브라우저 창을 닫으면(우측 X) 페이지의 heartbeat가 끊겨 노드 서버가 스스로 종료되고,
        // 여기서 서버 프로세스 종료를 감지해 런처(트레이)도 함께 종료한다.
        // 트레이의 "프로그램 종료"를 누르면 반대로 런처가 서버를 종료한다.
        private sealed class TrayApplicationContext : ApplicationContext
        {
            private readonly NotifyIcon notifyIcon;
            private readonly Control marshaler;
            private readonly string appUrl;
            private readonly string profileRoot;
            private bool exiting;

            public TrayApplicationContext(string appUrl, string profileRoot, Process serverProcess)
            {
                this.appUrl = appUrl;
                this.profileRoot = profileRoot;

                // 작업자 스레드(프로세스 종료 이벤트)에서 UI 스레드로 안전하게 호출하기 위한 핸들.
                marshaler = new Control();
                IntPtr forceHandleCreation = marshaler.Handle;

                ContextMenuStrip menu = new ContextMenuStrip();

                ToolStripMenuItem openItem = new ToolStripMenuItem("프로그램 다시 열기");
                openItem.Click += delegate
                {
                    OpenBrowser(appUrl, profileRoot);
                };

                ToolStripMenuItem exitItem = new ToolStripMenuItem("프로그램 종료");
                exitItem.Click += delegate
                {
                    ExitApplication();
                };

                menu.Items.Add(openItem);
                menu.Items.Add(exitItem);

                notifyIcon = new NotifyIcon();
                notifyIcon.Icon = SystemIcons.Application;
                notifyIcon.Text = "간편 부동산 장부 실행 중";
                notifyIcon.Visible = true;
                notifyIcon.ContextMenuStrip = menu;
                notifyIcon.DoubleClick += delegate
                {
                    OpenBrowser(appUrl, profileRoot);
                };

                TrackServerProcess(serverProcess);
            }

            // 노드 서버 프로세스가 종료되면(창 닫힘으로 인한 자동 종료 포함) 런처도 함께 종료한다.
            private void TrackServerProcess(Process process)
            {
                if (process == null)
                {
                    return;
                }

                try
                {
                    process.EnableRaisingEvents = true;
                    process.Exited += delegate
                    {
                        RequestExit();
                    };

                    if (process.HasExited)
                    {
                        RequestExit();
                    }
                }
                catch
                {
                    // 종료 이벤트를 사용할 수 없는 경우에는 트레이 메뉴로만 종료한다.
                }
            }

            private void RequestExit()
            {
                try
                {
                    if (marshaler.IsDisposed)
                    {
                        return;
                    }

                    marshaler.BeginInvoke((Action)ExitApplication);
                }
                catch
                {
                    // UI 스레드가 이미 종료된 경우 무시한다.
                }
            }

            private void ExitApplication()
            {
                if (exiting)
                {
                    return;
                }

                exiting = true;
                notifyIcon.Visible = false;
                ExitThread();
            }

            protected override void Dispose(bool disposing)
            {
                if (disposing)
                {
                    if (notifyIcon != null)
                    {
                        notifyIcon.Visible = false;
                        notifyIcon.Dispose();
                    }

                    if (marshaler != null)
                    {
                        marshaler.Dispose();
                    }
                }

                base.Dispose(disposing);
            }
        }

        private static void ExtractAppResources(string contentRoot)
        {
            foreach (string fileName in AppResourceFiles)
            {
                ExtractResource(fileName, Path.Combine(contentRoot, fileName));
            }
        }

        private static void ExtractInitialDatabase(string contentRoot)
        {
            string databasePath = Path.Combine(
                contentRoot,
                "data",
                "real-estate-office.sqlite"
            );

            if (File.Exists(databasePath))
            {
                return;
            }

            Directory.CreateDirectory(Path.GetDirectoryName(databasePath));
            ExtractResource("initial-database.sqlite", databasePath);
        }

        private static void ExtractResource(string resourceName, string destinationPath)
        {
            Assembly assembly = Assembly.GetExecutingAssembly();
            string temporaryPath = destinationPath + ".tmp";

            using (Stream input = assembly.GetManifestResourceStream(ResourcePrefix + resourceName))
            {
                if (input == null)
                {
                    throw new InvalidOperationException(
                        "Missing embedded file: " + resourceName
                    );
                }

                using (FileStream output = new FileStream(
                    temporaryPath,
                    FileMode.Create,
                    FileAccess.Write,
                    FileShare.None
                ))
                {
                    input.CopyTo(output);
                }
            }

            if (File.Exists(destinationPath))
            {
                File.Replace(temporaryPath, destinationPath, null);
            }
            else
            {
                File.Move(temporaryPath, destinationPath);
            }
        }

        private static void StopProcess(Process process)
        {
            if (process == null)
            {
                return;
            }

            try
            {
                if (!process.HasExited)
                {
                    process.Kill();
                    process.WaitForExit(3000);
                }
            }
            catch
            {
                // The process may already be closed.
            }
            finally
            {
                process.Dispose();
            }
        }

        private static string FindBrowser()
        {
            string programFilesX86 = Environment.GetFolderPath(
                Environment.SpecialFolder.ProgramFilesX86
            );
            string programFiles = Environment.GetFolderPath(
                Environment.SpecialFolder.ProgramFiles
            );
            string localAppData = Environment.GetFolderPath(
                Environment.SpecialFolder.LocalApplicationData
            );

            string[] candidates =
            {
                Path.Combine(programFilesX86, "Microsoft", "Edge", "Application", "msedge.exe"),
                Path.Combine(programFiles, "Microsoft", "Edge", "Application", "msedge.exe"),
                Path.Combine(localAppData, "Microsoft", "Edge", "Application", "msedge.exe"),
                Path.Combine(programFiles, "Google", "Chrome", "Application", "chrome.exe"),
                Path.Combine(programFilesX86, "Google", "Chrome", "Application", "chrome.exe")
            };

            foreach (string candidate in candidates)
            {
                if (File.Exists(candidate))
                {
                    return candidate;
                }
            }

            return null;
        }
    }
}
