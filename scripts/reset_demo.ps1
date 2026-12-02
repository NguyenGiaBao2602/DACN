# Explicit development operation: resets users, ciphertext and client fixture keys.
$ErrorActionPreference = 'Stop'
$taskRoot = Split-Path $PSScriptRoot -Parent
Set-Location -LiteralPath $taskRoot
& ./.venv/Scripts/python.exe tools/seed_demo.py --reset
if ($LASTEXITCODE -ne 0) { throw 'Đặt lại dữ liệu mẫu thất bại.' }
& ./.venv/Scripts/python.exe -m flask --app backend.run db upgrade
if ($LASTEXITCODE -ne 0) { throw 'Cập nhật cấu trúc cơ sở dữ liệu thất bại.' }
Write-Host 'Đã đặt lại dữ liệu mẫu. Hãy đăng xuất trên các trình duyệt và nạp lại đúng khóa bí mật mẫu mới.'
