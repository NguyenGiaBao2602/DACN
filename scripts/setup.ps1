param([switch]$SkipDemo)
$ErrorActionPreference = 'Stop'
$taskRoot = Split-Path $PSScriptRoot -Parent
Set-Location -LiteralPath $taskRoot
if (-not (Test-Path -LiteralPath '.venv/Scripts/python.exe')) {
    & python -m venv .venv
    if ($LASTEXITCODE -ne 0) { throw 'Cần cài Python phiên bản 3.11 trở lên.' }
}
$taskPython = Join-Path $taskRoot '.venv/Scripts/python.exe'
& $taskPython -m pip install -r backend/requirements.lock.txt
if ($LASTEXITCODE -ne 0) { throw 'Cài đặt thư viện Python thất bại.' }
if (-not (Test-Path -LiteralPath '.env')) {
    $taskSecret = & $taskPython -c 'import secrets; print(secrets.token_hex(48))'
    $taskEnv = "SECRET_KEY=$taskSecret`nVAULT_MODE=local`nVAULT_HOST=127.0.0.1`nVAULT_PORT=5000`nCLIENT_ORIGINS=http://localhost:5173,http://127.0.0.1:5173`n"
    [IO.File]::WriteAllText((Join-Path $taskRoot '.env'), $taskEnv, [Text.UTF8Encoding]::new($false))
}
& $taskPython -m flask --app backend.run db upgrade
if ($LASTEXITCODE -ne 0) { throw 'Cập nhật cấu trúc cơ sở dữ liệu thất bại.' }
Push-Location -LiteralPath frontend
try { & npm.cmd ci; if ($LASTEXITCODE -ne 0) { throw 'Cài đặt thư viện giao diện thất bại.' }; & npm.cmd run build; if ($LASTEXITCODE -ne 0) { throw 'Biên dịch giao diện thất bại.' } }
finally { Pop-Location }
if (-not $SkipDemo) { & $taskPython tools/seed_demo.py; if ($LASTEXITCODE -ne 0) { throw 'Khởi tạo dữ liệu mẫu thất bại.' } }
Write-Host 'Cài đặt hoàn tất. Chạy ứng dụng bằng: .\scripts\start.ps1' -ForegroundColor Green
