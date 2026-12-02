# Kết quả xác minh thực tế

Cập nhật: 2026-11-05 14:37 (Asia/Ho_Chi_Minh).

Môi trường Windows, Python 3.14.2, Node 24.13.0. Các số liệu bên dưới đọc từ report thực tế; không seed kết quả Pass.

| Nhóm | Kết quả | Bằng chứng |
|---|---|---|
| Pytest unit/integration | 43/43 Pass | artifacts/tests/pytest.xml |
| Browser E2E | 14/14 Pass | artifacts/e2e/results.json |
| Advanced UI | 5/5 Pass | artifacts/e2e/advanced-results.json |
| Interoperability | 4/4 Pass | artifacts/e2e/interop-results.json |
| HTTPS local | 4/4 Pass | artifacts/tls/results.json |
| Security KB1–KB4 Python | 4/4 Pass | artifacts/security/scenarios.json |

Benchmark Python: 45 phép đo thật; 3 sizes × 3 payload types × 5 repetitions. Browser advanced test xác nhận một batch tăng đúng 45 records, tải CSV có runtime WebCrypto. Không gộp hai môi trường.

## Kiểm tra đã thực hiện

- Luồng Alice browser encrypt/upload → Bob download/decrypt; downloaded bytes và trusted SHA-256 trùng.
- Python package → WebCrypto decrypt và WebCrypto package → Python decrypt. PKCS8 WebCrypto xuất được Python import; PKCS8 Python xuất được UI unlock.
- Share bằng rewrap tại client, Mallory giải mã khi được cấp quyền, revoke và 403; Admin không có decryption backdoor.
- Sai khóa, sửa ciphertext/tag/AAD, oversized body, path traversal, CSRF/origin, logout/password session invalidation, key history, real audit/CSV.
- Positive upload boundaries 0 và 50 MiB; metadata quá 50 MiB và actual request body quá 51 MiB bị chặn.
- Rate limiting vẫn hoạt động sau isolated KB3 worker.
- Browser UI loading, empty, error/retry, tạo/xuất/nhập/xoay khóa, profile save, notifications và global search.
- Responsive 390/820/1366/1440/1920px; reduced-motion; screenshots trong artifacts/e2e.
- OpenSSL sinh và verify certificates; local HTTPS xác thực CA/hostname, cookie Secure/HttpOnly, HSTS, explicit credentialed CORS, độc lập static client/SPA/CSP.
- setup.ps1 -SkipDemo, reset_demo.ps1 và start.ps1 đã chạy thành công; build TypeScript/Vite đã thành công. stop.ps1 được kiểm tra khi kết thúc phiên.

## Chưa xác minh / giới hạn

- Chưa khởi tạo và chạy thực tế ba VM/hypervisor. Có deployment guide, TLS SAN và origin/cookie configuration; không thay chúng bằng tuyên bố triển khai đã thành công.
- Chưa có penetration test độc lập, security audit production, multi-worker/load test hay recovery drill.
- Browser-reported lab/benchmark/decryption events không phải remote attestation.
- GCM/manifest hash không chứng minh người gửi; metadata lộ; revocation không recall bản sao đã tải.
- Bản build có informational Rollup warnings về pure annotation trong Zod; không có TypeScript/build error.

Xem threat_model.md, benchmark_methodology.md và coverage.md để hiểu phạm vi của kết quả.
