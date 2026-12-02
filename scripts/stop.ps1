$ErrorActionPreference = 'Stop'
$taskRoot = Split-Path $PSScriptRoot -Parent
$taskStatePath = Join-Path $taskRoot 'runtime/processes.json'
$taskPython = Join-Path $taskRoot '.venv\Scripts\python.exe'
$taskNode = (Get-Command node.exe -ErrorAction SilentlyContinue).Source
$taskManagedIds = @{}
$taskStopped = $false
function Stop-VaultProcessTree([int]$TaskProcessId) {
    $taskChildren = Get-CimInstance Win32_Process -Filter "ParentProcessId=$TaskProcessId" -ErrorAction SilentlyContinue
    foreach ($taskChild in $taskChildren) { Stop-VaultProcessTree -TaskProcessId $taskChild.ProcessId }
    Stop-Process -Id $TaskProcessId -ErrorAction SilentlyContinue
    $script:taskStopped = $true
}

if (Test-Path -LiteralPath $taskStatePath) {
    $taskState = Get-Content -LiteralPath $taskStatePath -Raw -Encoding UTF8 | ConvertFrom-Json
    foreach ($taskEntry in @($taskState.backend,$taskState.client)) {
        if (-not $taskEntry) { continue }
        $taskProcess = Get-Process -Id $taskEntry.id -ErrorAction SilentlyContinue
        if ($taskProcess -and $taskProcess.StartTime.ToUniversalTime().ToString('o') -eq $taskEntry.started) {
            $taskManagedIds[[int]$taskProcess.Id] = $true
            Stop-VaultProcessTree -TaskProcessId $taskProcess.Id
        }
    }
}

# Recover app processes left behind if the state file was lost or removed.
$taskFallbacks = @(
    @{ Port = 5000; Executable = $taskPython; Argument = '(?i)(^|\s)backend[\\/]+run\.py(\s|$)' },
    @{ Port = 5173; Executable = $taskNode; Argument = '(?i)(^|\s)node_modules[\\/]vite[\\/]bin[\\/]vite\.js(\s|$).*(^|\s)--port\s+5173(\s|$)' }
)
foreach ($taskFallback in $taskFallbacks) {
    $taskListeners = Get-NetTCPConnection -LocalPort $taskFallback.Port -State Listen -ErrorAction SilentlyContinue
    foreach ($taskListener in $taskListeners) {
        $taskId = [int]$taskListener.OwningProcess
        if ($taskManagedIds.ContainsKey($taskId)) { continue }
        $taskCandidate = Get-CimInstance Win32_Process -Filter "ProcessId=$taskId" -ErrorAction SilentlyContinue
        if (-not $taskCandidate -or
            $taskCandidate.CommandLine.IndexOf($taskFallback.Executable, [StringComparison]::OrdinalIgnoreCase) -lt 0 -or
            $taskCandidate.CommandLine -notmatch $taskFallback.Argument) { continue }
        if ($taskFallback.Port -eq 5173) {
            try {
                $taskPage = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:5173/' -TimeoutSec 3
                if ($taskPage.StatusCode -ne 200 -or $taskPage.Content -notmatch '<title>SecureVault|/@vite/client') { continue }
            } catch {
                continue
            }
        }
        Stop-VaultProcessTree -TaskProcessId $taskId
    }
}

if (Test-Path -LiteralPath $taskStatePath) {
    Remove-Item -LiteralPath $taskStatePath
}
if ($taskStopped) {
    Write-Host 'Đã dừng các tiến trình SecureVault.'
} else {
    Write-Host 'Không tìm thấy tiến trình SecureVault nào đang được quản lý.'
}
