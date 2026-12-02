param([switch]$Browser)
$ErrorActionPreference = 'Stop'
$taskRoot = Split-Path $PSScriptRoot -Parent
Set-Location -LiteralPath $taskRoot
& ./.venv/Scripts/python.exe -m pytest --junitxml=artifacts/tests/pytest.xml
if ($LASTEXITCODE -ne 0) { throw 'Bộ kiểm thử Python có phép thử thất bại.' }
& ./.venv/Scripts/python.exe tools/security_test_runner.py
if ($LASTEXITCODE -ne 0) { throw 'Có kịch bản bảo mật chưa đạt.' }
Push-Location -LiteralPath frontend
try {
    & npm.cmd run build
    if ($LASTEXITCODE -ne 0) { throw 'Biên dịch giao diện thất bại.' }
    if ($Browser) {
        & npx.cmd playwright install chromium
        if ($LASTEXITCODE -ne 0) { throw 'Cài đặt trình duyệt kiểm thử thất bại.' }
        & npm.cmd run test:e2e
        if ($LASTEXITCODE -ne 0) { throw 'Kiểm thử đầu cuối thất bại. Kiểm tra xem máy chủ và giao diện đã chạy chưa.' }
        & node tests/advanced.mjs
        if ($LASTEXITCODE -ne 0) { throw 'Kiểm thử giao diện nâng cao có lỗi.' }
        & node tests/vietnamese.mjs
        if ($LASTEXITCODE -ne 0) { throw 'Kiểm thử giao diện tiếng Việt có lỗi.' }
    }
} finally { Pop-Location }
if ($Browser) {
    & ./.venv/Scripts/python.exe tools/verify_interop.py
    if ($LASTEXITCODE -ne 0) { throw 'Kiểm tra tương thích giữa trình duyệt và Python thất bại.' }
}
