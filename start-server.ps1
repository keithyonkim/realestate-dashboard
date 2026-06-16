param(
    [int]$Port = 4173,
    [switch]$Lan
)

$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$bundledNode = Join-Path $projectRoot "runtime\node.exe"
$codexNode = Join-Path $env:USERPROFILE ".cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
$nodeCommand = Get-Command node -ErrorAction SilentlyContinue
$nodePath = @(
    $bundledNode
    $codexNode
    if ($nodeCommand) { $nodeCommand.Source }
) | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | Select-Object -First 1

if (-not $nodePath) {
    throw "Node.js 24 or later was not found. Add runtime\node.exe."
}

$hostAddress = if ($Lan) { "0.0.0.0" } else { "127.0.0.1" }

Write-Host ""
Write-Host "Starting Integrated Real Estate Office SQLite server."
Write-Host "Browser URL: http://127.0.0.1:$Port"
if ($Lan) {
    Write-Host "LAN mode is enabled."
}
Write-Host "Press Ctrl+C to stop the server."
Write-Host ""

& $nodePath --no-warnings (Join-Path $projectRoot "server.js") "--host=$hostAddress" "--port=$Port" "--open-browser"
