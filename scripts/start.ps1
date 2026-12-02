$ErrorActionPreference = 'Stop'
$taskRoot = Split-Path $PSScriptRoot -Parent
$taskPython = Join-Path $taskRoot '.venv/Scripts/python.exe'
$taskVite = Join-Path $taskRoot 'frontend/node_modules/vite/bin/vite.js'
if (-not (Test-Path -LiteralPath $taskPython) -or -not (Test-Path -LiteralPath $taskVite)) { throw 'Hãy chạy scripts/setup.ps1 để cài đặt trước.' }
$taskLogs = Join-Path $taskRoot 'runtime/logs'
New-Item -ItemType Directory -Force -Path $taskLogs | Out-Null
foreach ($taskPort in @(5000,5173)) {
    if (Get-NetTCPConnection -LocalPort $taskPort -State Listen -ErrorAction SilentlyContinue) { throw "Cổng $taskPort đang được sử dụng. Hãy dừng phiên chạy hiện tại trước." }
}
$taskBackend = Start-Process -FilePath $taskPython -ArgumentList 'backend/run.py' -WorkingDirectory $taskRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $taskLogs 'backend.out.log') -RedirectStandardError (Join-Path $taskLogs 'backend.err.log')
$taskNode = (Get-Command node.exe).Source
$taskClient = Start-Process -FilePath $taskNode -ArgumentList @('node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','5173','--strictPort') -WorkingDirectory (Join-Path $taskRoot 'frontend') -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $taskLogs 'client.out.log') -RedirectStandardError (Join-Path $taskLogs 'client.err.log')
$taskProcesses = @{backend=@{id=$taskBackend.Id;started=$taskBackend.StartTime.ToUniversalTime().ToString('o')};client=@{id=$taskClient.Id;started=$taskClient.StartTime.ToUniversalTime().ToString('o')}}
$taskProcesses | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $taskRoot 'runtime/processes.json') -Encoding UTF8
$taskReady = $false
for ($taskAttempt=0; $taskAttempt -lt 20; $taskAttempt++) {
    Start-Sleep -Milliseconds 500
    try { $taskResponse=Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:5173/api/health'; if($taskResponse.StatusCode -eq 200){$taskReady=$true;break} } catch { }
}
if (-not $taskReady) { & (Join-Path $PSScriptRoot 'stop.ps1'); throw 'Không khởi động được ứng dụng. Kiểm tra nhật ký trong runtime/logs.' }
Write-Host 'SecureVault: http://127.0.0.1:5173' -ForegroundColor Green
Write-Host 'API: http://127.0.0.1:5000/api/health | Dừng ứng dụng: .\scripts\stop.ps1'
