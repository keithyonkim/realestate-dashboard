$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$sourcePath = Join-Path $projectRoot "exe-wrapper\Launcher.cs"
$outputDirectoryName =
    ([string][char]0xBC30) + [char]0xD3EC + [char]0xC6A9 + "_EXE"
$outputFileName =
    ([string][char]0xAC04) + [char]0xD3B8 + [char]0xBD80 + [char]0xB3D9 +
    [char]0xC0B0 + [char]0xC7A5 + [char]0xBD80 + ".exe"
$outputDirectory = Join-Path $projectRoot $outputDirectoryName
$outputPath = Join-Path $outputDirectory $outputFileName

$compilerCandidates = @(
    "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe",
    "$env:WINDIR\Microsoft.NET\Framework\v4.0.30319\csc.exe"
)
$compiler = $compilerCandidates |
    Where-Object { Test-Path -LiteralPath $_ } |
    Select-Object -First 1

if (-not $compiler) {
    throw "Windows C# compiler could not be found."
}

$nodeCandidates = @(
    (Join-Path $projectRoot "runtime\node.exe"),
    (Join-Path $env:USERPROFILE ".cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe")
)
$nodeCommand = Get-Command node -ErrorAction SilentlyContinue
if ($nodeCommand) {
    $nodeCandidates += $nodeCommand.Source
}
$nodePath = $nodeCandidates |
    Where-Object { $_ -and (Test-Path -LiteralPath $_) } |
    Select-Object -First 1

if (-not $nodePath) {
    throw "Node.js 24 or later could not be found."
}

$nodeVersionText = & $nodePath --version
$nodeMajorVersion = [int](($nodeVersionText -replace '^v', '').Split('.')[0])
if ($nodeMajorVersion -lt 24) {
    throw "Node.js 24 or later is required. Found: $nodeVersionText"
}

$sourceDatabase = Join-Path $projectRoot "data\real-estate-office.sqlite"
if (-not (Test-Path -LiteralPath $sourceDatabase)) {
    throw "Integrated database could not be found: $sourceDatabase"
}

$resourceFiles = @(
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
)

New-Item -ItemType Directory -Force -Path $outputDirectory | Out-Null

if (Test-Path -LiteralPath $outputPath) {
    Remove-Item -LiteralPath $outputPath -Force
}

$compilerArguments = @(
    "/nologo",
    "/target:winexe",
    "/optimize+",
    "/reference:System.dll",
    "/reference:System.Drawing.dll",
    "/reference:System.Windows.Forms.dll",
    "/out:$outputPath"
)

foreach ($resourceFile in $resourceFiles) {
    $resourcePath = Join-Path $projectRoot $resourceFile

    if (-not (Test-Path -LiteralPath $resourcePath)) {
        throw "Required app file is missing: $resourceFile"
    }

    $compilerArguments += "/resource:$resourcePath,listingboard.$resourceFile"
}

$compilerArguments += "/resource:$nodePath,listingboard.node.exe"
$compilerArguments += "/resource:$sourceDatabase,listingboard.initial-database.sqlite"
$compilerArguments += $sourcePath

& $compiler @compilerArguments

if ($LASTEXITCODE -ne 0) {
    throw "EXE build failed with exit code $LASTEXITCODE."
}

Write-Host "Built: $outputPath"
Write-Host "Initial integrated database is embedded in the EXE."
