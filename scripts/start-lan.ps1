param([Parameter(Mandatory=$true)][string]$HostAddress)
$ErrorActionPreference = 'Stop'
$taskRoot = Split-Path $PSScriptRoot -Parent
$taskAddress = $null
if (-not [Net.IPAddress]::TryParse($HostAddress, [ref]$taskAddress) -or
    $taskAddress.AddressFamily -ne [Net.Sockets.AddressFamily]::InterNetwork) {
    throw 'HostAddress must be a valid IPv4 address.'
}
$HostAddress = $taskAddress.ToString()
$taskEnvPath = Join-Path $taskRoot '.env'
if (-not (Test-Path -LiteralPath $taskEnvPath)) { throw 'Missing .env. Run scripts/setup.ps1 first.' }

function Get-LanEnvValue([string]$Name) {
    $pattern = '^\s*' + [regex]::Escape($Name) + '\s*=\s*'
    $line = Get-Content -LiteralPath $taskEnvPath | Where-Object { $_ -match $pattern } | Select-Object -Last 1
    if (-not $line) { return '' }
    return (($line -replace $pattern, '').Trim().Trim('"').Trim("'"))
}

$taskApiOrigin = "https://$HostAddress`:5000"
$taskClientOrigin = "https://$HostAddress`:5173"
if ((Get-LanEnvValue 'VAULT_MODE') -ne 'lab') { throw 'Set VAULT_MODE=lab in .env to require HTTPS for LAN access.' }
if ((Get-LanEnvValue 'VAULT_HOST') -ne $HostAddress) { throw "Set VAULT_HOST=$HostAddress in .env." }
if ((Get-LanEnvValue 'VAULT_PORT') -ne '5000') { throw 'Set VAULT_PORT=5000 in .env.' }
if ((Get-LanEnvValue 'SESSION_SAMESITE') -ne 'Lax') { throw 'Set SESSION_SAMESITE=Lax in .env.' }
if ((Get-LanEnvValue 'CLIENT_ORIGINS') -ne $taskClientOrigin) {
    throw "Set CLIENT_ORIGINS=$taskClientOrigin in .env."
}

$taskPython = Join-Path $taskRoot '.venv\Scripts\python.exe'
$taskCertValue = Get-LanEnvValue 'TLS_CERT'
$taskKeyValue = Get-LanEnvValue 'TLS_KEY'
if (-not $taskCertValue -or -not $taskKeyValue) { throw 'Set TLS_CERT and TLS_KEY in .env.' }
$taskCert = if ([IO.Path]::IsPathRooted($taskCertValue)) { $taskCertValue } else { Join-Path $taskRoot $taskCertValue }
$taskKey = if ([IO.Path]::IsPathRooted($taskKeyValue)) { $taskKeyValue } else { Join-Path $taskRoot $taskKeyValue }
if (-not (Test-Path -LiteralPath $taskPython) -or
    -not (Test-Path -LiteralPath $taskCert) -or
    -not (Test-Path -LiteralPath $taskKey)) {
    throw 'Python environment or configured TLS certificate/key is missing.'
}

foreach ($taskPort in @(5000, 5173)) {
    if (Get-NetTCPConnection -LocalPort $taskPort -State Listen -ErrorAction SilentlyContinue) {
        throw "Port $taskPort is in use. Stop the current app with .\scripts\stop.ps1 first."
    }
}

$taskPreviousApiUrl = $env:VITE_API_URL
$taskPreviousShowDemoAccounts = $env:VITE_SHOW_DEMO_ACCOUNTS
try {
    Push-Location (Join-Path $taskRoot 'frontend')
    $env:VITE_API_URL = $taskApiOrigin
    $env:VITE_SHOW_DEMO_ACCOUNTS = 'true'
    & npm.cmd run build
    if ($LASTEXITCODE -ne 0) { throw 'Frontend LAN build failed.' }
} finally {
    Pop-Location
    if ($null -eq $taskPreviousApiUrl) {
        Remove-Item Env:\VITE_API_URL -ErrorAction SilentlyContinue
    } else {
        $env:VITE_API_URL = $taskPreviousApiUrl
    }
    if ($null -eq $taskPreviousShowDemoAccounts) {
        Remove-Item Env:\VITE_SHOW_DEMO_ACCOUNTS -ErrorAction SilentlyContinue
    } else {
        $env:VITE_SHOW_DEMO_ACCOUNTS = $taskPreviousShowDemoAccounts
    }
}

$taskLogs = Join-Path $taskRoot 'runtime\logs'
New-Item -ItemType Directory -Force -Path $taskLogs | Out-Null
$taskBackend = $null
$taskClient = $null
try {
    $taskBackend = Start-Process -FilePath $taskPython -ArgumentList 'backend/run.py' `
        -WorkingDirectory $taskRoot -WindowStyle Hidden -PassThru `
        -RedirectStandardOutput (Join-Path $taskLogs 'lan-backend.out.log') `
        -RedirectStandardError (Join-Path $taskLogs 'lan-backend.err.log')
    $taskClientArgs = @(
        'tools/serve_client.py', '--host', $HostAddress, '--port', '5173',
        '--cert', ('"{0}"' -f $taskCert), '--key', ('"{0}"' -f $taskKey),
        '--api-origin', $taskApiOrigin
    )
    $taskClient = Start-Process -FilePath $taskPython -ArgumentList $taskClientArgs `
        -WorkingDirectory $taskRoot -WindowStyle Hidden -PassThru `
        -RedirectStandardOutput (Join-Path $taskLogs 'lan-client.out.log') `
        -RedirectStandardError (Join-Path $taskLogs 'lan-client.err.log')
    $taskProcesses = @{
        backend = @{ id = $taskBackend.Id; started = $taskBackend.StartTime.ToUniversalTime().ToString('o') }
        client = @{ id = $taskClient.Id; started = $taskClient.StartTime.ToUniversalTime().ToString('o') }
    }
    $taskRuntime = Join-Path $taskRoot 'runtime'
    New-Item -ItemType Directory -Force -Path $taskRuntime | Out-Null
    $taskProcesses | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $taskRuntime 'processes.json') -Encoding UTF8
} catch {
    if ($taskClient) { Stop-Process -Id $taskClient.Id -ErrorAction SilentlyContinue }
    if ($taskBackend) { Stop-Process -Id $taskBackend.Id -ErrorAction SilentlyContinue }
    throw
}

$taskReady = $false
for ($taskAttempt = 0; $taskAttempt -lt 30; $taskAttempt++) {
    Start-Sleep -Milliseconds 500
    try {
        $taskApiResponse = Invoke-WebRequest -UseBasicParsing -Uri "$taskApiOrigin/api/health" -TimeoutSec 2
        $taskClientResponse = Invoke-WebRequest -UseBasicParsing -Uri "$taskClientOrigin/" -TimeoutSec 2
        if ($taskApiResponse.StatusCode -eq 200 -and
            $taskApiResponse.Content -match 'SecureVault/1' -and
            $taskClientResponse.StatusCode -eq 200 -and
            $taskClientResponse.Content -match 'SecureVault') {
            $taskReady = $true
            break
        }
    } catch { }
}
if (-not $taskReady) {
    & (Join-Path $PSScriptRoot 'stop.ps1')
    throw 'LAN startup failed. Trust the lab CA on this PC and inspect runtime/logs/lan-*.err.log.'
}
Write-Host "SecureVault LAN: $taskClientOrigin" -ForegroundColor Green
Write-Host "API: $taskApiOrigin/api/health"
Write-Host 'Open the LAN URL from both PCs. Stop with .\scripts\stop.ps1.'
