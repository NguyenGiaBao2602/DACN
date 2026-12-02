# Đối chiếu yêu cầu và bằng chứng

Master prompt gốc được giữ tại `PROJECT_REQUIREMENTS.vi.md`. Phần này ánh xạ các nhóm mục tiêu nghiệm thu; do đề cương chi tiết định nghĩa M1–M5 không được đính kèm, ký hiệu M1–M5 dưới đây là nhóm đối chiếu của implementation, không khẳng định trùng đánh số của một đề cương khác.

| Nhóm | Triển khai | Bằng chứng thực tế |
|---|---|---|
| M1 — Mật mã lai | AES-256-GCM, 96-bit nonce, 128-bit tag; RSA3072 OAEP SHA256/MGF1; canonical AAD; encrypted hash manifest | Pytest crypto; WebCrypto↔Python interop; browser package round trip |
| M2 — Truyền/nhận và quyền | Cookie auth + CSRF, per-file ACL, share by client rewrap, revoke/delete, role boundary | API integration; Alice→Bob UI; share→Mallory→revoke403; Admin403 |
| M3 — Đánh giá bảo mật | KB1/2/3/4 isolated fixtures, real denial audit, tampering and wrong-key rejection | `artifacts/security/scenarios.json`, browser KB evidence, pytest |
| M4 — Hiệu năng | 45 Python measurements; 45 browser measurements per invocation; environment filters, CSV, summary and charts | CLI JSON/CSV, DB benchmark_runs, advanced browser tests |
| M5 — Demo và triển khai | React SaaS interface, Flask API, SQLite migrations, 6 decryptable demo packages, PowerShell, HTTPS + 3VM guides | Build, E2E screenshots, startup checks, verified local HTTPS. Chưa chạy ba VM thật |

## 20 nhóm kiểm thử bắt buộc

1. AES key 256-bit: `test_aes_256_key`.
2. AES round trip: `test_aes_gcm_roundtrip`.
3. RSA wrap/unwrap: `test_rsa_oaep_wrap_unwrap`.
4. Wrong RSA: Python test + KB4 + browser rejection test.
5. Ciphertext tampering: parametrized crypto test + KB2.
6. Tag tampering: cùng parametrized test, chạy riêng case tag + KB2.
7. AAD mismatch: Python test + browser rejection test.
8. Exact file restoration: Python equality + browser downloaded-byte comparison.
9. Original/restored SHA-256: encrypted-manifest verification + independent expected hash in E2E.
10. Anonymous upload 401: `test_unauthenticated_upload_rejected`.
11. Unauthorized file403: API integration + KB3 + browser revoke test.
12. Authorized download: Alice/Bob workflow test; only current-user wrapped keys returned.
13. No plaintext/private key in server storage/DB: `test_no_plaintext_or_private_keys_on_storage`; actual demo layout inspection.
14. Invalid/missing file ID: parametrized integration tests.
15. Oversized upload: declared metadata >50 MiB and real request >51 MiB; accepted 0/50 MiB boundary cases.
16. Audit: denial/upload scope + CSV/JSON tests.
17. Benchmark CSV: actual measured Python row integration + browser CSV download.
18. Alice→Bob full path: integration and browser UI, bytes identical.
19. Rotation: old grant still decrypts with old key; new key cannot; retired history and UI encrypted backups.
20. Loading/error/empty states: controlled route failure/delay in E2E; retry restores real empty view.

Ngoài ra kiểm tra CSRF/origin, password invalidation, logout, private-key rejection, path traversal, duplicate IDs, admin không bypass ACL, rate-limit vẫn hoạt động sau isolated KB3, responsive 390/820/1366/1440/1920px, reduced motion, TLS trust/hostname/cookies/CORS/CSP. Mỗi kết quả lưu trong report, không thay test bằng ảnh hoặc hardcode Pass.

## Lựa chọn và phần giới hạn

React/Vite/TypeScript, Lucide, Recharts, Motion, TanStack Query và Zod được dùng. Design system dùng CSS/components riêng; không dùng Tailwind, shadcn hay React Hook Form vì chúng là stack ưu tiên, không phải điều kiện bắt buộc. Flask backend và Web Crypto client là các thành phần bắt buộc đã giữ.

Browser benchmark là client-reported; backend không chạy cryptographic benchmark để tránh xử lý private key file trên VM2. CLI độc lập nhập DB local; raw data giữ trong artifacts. API aliases dashboard cung cấp cùng một snapshot nhất quán. Pagination/sort/filter file làm ở client cho quota demo; cần server pagination khi mở rộng.

Chưa tự động hóa provisioning hypervisor/ba VM thật, penetration test, backup recovery production, streaming encryption cho file lớn hơn 50 MiB, sender signatures, multi-worker shared rate limiting hoặc malware scanning. Những phần này không được quảng bá là đã kiểm chứng.
