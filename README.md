# SecureVault — Nền tảng bảo vệ tệp bằng mã hóa lai

**Giao diện đã được Việt hóa:** trang chủ, biểu mẫu, quản lý tệp/khóa, nhật ký, phòng thử nghiệm, thống kê và cài đặt. Phông Be Vietnam Pro hỗ trợ tiếng Việt có dấu; số liệu và ngày giờ hiển thị theo quy ước Việt Nam. Mở **Hướng dẫn sử dụng** trong ứng dụng để xem từng bước, thuật ngữ và câu hỏi thường gặp.

Tài liệu cho người dùng: **[Hướng dẫn sử dụng chi tiết bằng tiếng Việt](docs/huong_dan_su_dung.md)**.

Sơ đồ chức năng theo vai trò: **[Use Case SecureVault](docs/use_case.md)**.

Đồ án **Xây dựng và đánh giá giải pháp bảo vệ tệp tin khi lưu trữ và truyền tải bằng mã hóa lai AES-GCM và RSA-OAEP**. Ứng dụng chạy local trên Windows, có backend Flask/SQLite, frontend React/TypeScript và Web Crypto thật. Không cần cloud trả phí hoặc Docker.

## Chạy nhanh trên Windows

Yêu cầu Python **3.11+**, Node.js **22.12+** (hoặc Node 24 LTS), npm, PowerShell. Máy thực nghiệm đã dùng Python 3.14.2 / Node 24.13.0. Cần Internet lần đầu để cài dependencies; font và thư viện sau build được phục vụ local.

Mở PowerShell tại thư mục dự án:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\setup.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\start.ps1
```

Mở **http://127.0.0.1:5173**. API: http://127.0.0.1:5000/api/health. Script start chạy các process ẩn, ghi PID/thời gian khởi động và log trong `runtime/`; không mở nhiều cửa sổ terminal. Dừng bằng:

```powershell
.\scripts\stop.ps1
```

Để chạy hai client Windows trên cùng mạng LAN, xem [hướng dẫn triển khai LAN](docs/lan_two_computers.md). Cấu hình này dùng HTTPS và chứng chỉ CA lab; không mở các cổng ra Internet.

`setup.ps1` tạo venv, cài Python lockfile/npm lockfile, sinh secret ngẫu nhiên vào `.env` nếu chưa có, chạy migration, build frontend và seed demo nếu database chưa có user. Không ghi đè dữ liệu đã có. `-SkipDemo` bỏ qua seed. Không sử dụng `.env.example` với SECRET_KEY rỗng làm cấu hình thật.

Chạy thủ công trong hai terminal nếu cần xem log trực tiếp:

```powershell
.\.venv\Scripts\python.exe backend/run.py
```

```powershell
cd frontend
npm run dev
```

HTTP chỉ cho phép loopback trong chế độ local. Triển khai VM cần HTTPS tin cậy cho cả client và API; xem hướng dẫn bên dưới.

## Tài khoản và khóa demo — chỉ development

| Tài khoản | Email | Vai trò |
|---|---|---|
| Alice Nguyen | alice@securevault.test | Chủ sở hữu / người gửi |
| Bob Tran | bob@securevault.test | Người nhận |
| Mallory Le | mallory@securevault.test | User không có quyền trên 6 file seed |
| Demo Admin | admin@securevault.test | Xem audit hệ thống, nhập phép đo; không bypass quyền file |

Mật khẩu đăng nhập chung: **`VaultDemo!2026Strong`**.

Trong giao diện hiện tại, vào Quản lý khóa → Tạo cặp khóa RSA và đặt PIN 6 số. Khóa được tạo trên thiết bị rồi lưu trong kho dưới dạng mã hóa bằng PIN; hãy lưu mã khôi phục khi được hiển thị. Dùng Quên PIN cùng mã khôi phục để đặt PIN mới mà vẫn giữ khóa. Các tệp PEM trong `client-data/` là fixture cho công cụ kiểm thử/CLI, không được giao diện hiện tại tự nạp.

Seed có **6 package mã hóa**: Confidential_Report.txt, Internal_Contract.pdf, Project_Proposal.pdf, Finance_Overview.csv, Research_Data.bin, Demo_1MB.bin. Hai file Demo_10MB.bin và Demo_50MB.bin cũng được sinh ở client để thử upload. Các PDF nhỏ được sinh đúng cấu trúc PDF; mọi nội dung là dữ liệu tổng hợp. Tệp khóa trong `client-data/` là fixture CLI/kiểm thử cũ, không được giao diện hiện tại tự nạp. Với khóa tạo từ giao diện, database chỉ lưu bản khóa bí mật đã mã hóa bằng PIN và mã khôi phục; PIN và khóa rõ không được gửi lên API.

Nút Demo trên màn hình login chỉ điền form; vẫn thực hiện authentication thật. Không dùng các credential này ngoài môi trường development.

## Chức năng đã triển khai

- Landing page với vault minh họa CSS, responsive, dark/light, page transitions, counters dựa dữ liệu thật, reduced-motion, loading/empty/error/toast/dialog.
- Đăng ký, đăng nhập, logout, đổi password, sửa profile; password Argon2id, CSRF + origin whitelist, HttpOnly session cookie, TTL 2 giờ và invalidation bằng session_version. Secure cookie ở HTTPS.
- RSA-3072 generate/import/export tại client, encrypted PKCS8 PBES2/PBKDF2-HMAC-SHA256 600k/AES256-CBC, public SPKI fingerprint SHA-256, version/rotation/history.
- Kéo/thả tệp ≤50 MiB, chọn người nhận bằng username và backend tra cứu khóa công khai đang hoạt động; AES-256-GCM tại browser, OAEP wrapping riêng từng recipient; XHR upload phần trăm byte thật và trạng thái giai đoạn thật. Luồng này tin cậy backend phân phối đúng khóa, không xác minh khóa qua kênh độc lập. Nếu khóa Alice đã unlock và khớp public key của Alice, client giữ một wrapped copy cho Alice.
- File list/card view, search/sort/filter/pagination, metadata, package download, decrypt/download local, optional trusted original hash, client rewrapping để share, owner revoke/delete, activity history.
- Dashboard tổng hợp SQL thật, upload trends, file type distribution, audit timeline; audit filter theo user/date/action/result, CSV/JSON và security operation counts. User xem audit của mình, admin xem audit toàn hệ thống.
- KB1–KB4 với fixture riêng, Pass/Fail từ phép thử, JSON evidence có nguồn rõ ràng; API ACL probe chạy trong subprocess/database tách biệt.
- Benchmark Python và WebCrypto tách môi trường, 1/10/50 MiB × TXT/PDF-prefixed/binary × 5, timing/throughput/overhead, median/min/max/mean/stddev, chart và CSV.
- CLI encrypt/decrypt/keygen tương thích browser, Flask-Migrate, script demo/reset/tests/TLS, OpenAPI và tài liệu 3 VM.

## Source code

```text
backend/
  app/                 Flask factory, models, API, schema validation, isolated lab
  migrations/          Alembic migration ban đầu
  tests/               Pytest unit + integration
  run.py               API runner (local hoặc lab HTTPS)
  acl_probe.py         Worker KB3 không xử lý khóa mã hóa tệp
  requirements*.txt    Dependency ranges và lockfile thực nghiệm
frontend/
  src/components/      Shared UI, architecture
  src/contexts/        Auth, client key session, preferences, notifications
  src/crypto/          Web Crypto + standard PKCS8 ASN.1 encoding
  src/layouts/         Sidebar/topbar/main workspace
  src/pages/           Landing/auth/dashboard/files/keys/lab/audit/analytics/settings
  src/services/        Credentialed API, CSRF, XHR progress, local downloads
  tests/               Playwright browser E2E và advanced checks
  public/              Architecture SVG
tools/                 Reference crypto, seed/generators, benchmark, CLI, verification
deployment/            VM1/VM2/VM3 guides và TLS scripts
scripts/               Windows setup/start/stop/reset/tests
docs/                  Architecture, ERD, OpenAPI, threat model, methodology, demo
client-data/           Generated trusted-client fixtures (gitignored)
runtime/server/        SQLite, session secret, ciphertext only (gitignored)
artifacts/             Real test reports, screenshots, benchmark/evidence (gitignored)
```

## Kiến trúc 3 VM

```mermaid
flowchart LR
  A[VM1 .11 Sender\nTrusted React + Web Crypto] -->|HTTPS username lookup| S[VM2 .12\nFlask + SQLite + ciphertext]
  S -->|Active public key for username| A
  A -->|HTTPS ciphertext + wrapped keys| S
  S -->|HTTPS package + recipient wrapped key| B[VM3 .13 Receiver\nIndependent trusted client]
  B -->|Public SPKI only| S
```

VM2 không phục vụ JavaScript xử lý private key cho VM1/VM3. Local dùng Vite proxy để cùng origin; lab build client với API origin rõ ràng, phục vụ từ HTTPS server độc lập trên VM1/VM3. Hướng dẫn: [VM1](deployment/vm1/README.md), [VM2](deployment/vm2/README.md), [VM3](deployment/vm3/README.md), [TLS](deployment/tls/README.md).

Khuyến nghị hosts sender/api/receiver.securevault.test ánh xạ đúng IP .11/.12/.13 để cookie SameSite=Lax dùng được giữa các origin cùng site. Raw IP khác nhau là cross-site: xem cấu hình cookie trong VM1 guide. Không dùng CORS wildcard/disable TLS verification.

## Luồng mã hóa và giải mã

```mermaid
flowchart LR
 F[Original file] --> H[Protected SHA-256 manifest]
 H --> E[AES-256-GCM\nFresh key + nonce + canonical AAD]
 E --> C[Ciphertext + separate tag]
 K[Random 32-byte AES key] --> W[RSA-3072 OAEP SHA-256]
 P[Verified recipient SPKI] --> W
 C --> U[Upload ciphertext package over TLS]
 W --> U
```

```mermaid
flowchart LR
 D[Authorized ciphertext download] --> A[Check protocol and canonical AAD]
 R[Encrypted PKCS8 + passphrase\nClient only] --> K[Unlock matching RSA private key]
 K --> W[OAEP unwrap AES]
 A --> G[GCM authenticate and decrypt]
 W --> G
 G --> V[Verify protected manifest hash\nOptional independent original hash]
 V --> O[Create output only after all checks pass]
```

Package v1 dùng JSON/base64 khi export `.svault`; API upload multipart ciphertext thô để tránh base64 overhead trên request. Tag 16 byte lưu riêng, nonce 12 byte. AAD compact JSON theo thứ tự file_id, package_version, original_filename, mime_type, original_size. Payload encrypted có uint32 big-endian manifest length + UTF-8 manifest `{sha256}` + original bytes. Không có public plaintext hash ở VM2.

Chi tiết format/trust: [architecture.md](docs/architecture.md). ERD/migration: [database.md](docs/database.md). API: [api.md](docs/api.md), [OpenAPI JSON](docs/openapi.json). Không gộp cryptographic engine Python vào API storage service.

## Kiểm thử và bằng chứng

```powershell
.\scripts\run_tests.ps1
# Cần start.ps1 đang chạy khi thêm Browser:
.\scripts\run_tests.ps1 -Browser
```

Hoặc chạy riêng:

```powershell
.\.venv\Scripts\python.exe -m pytest --junitxml=artifacts/tests/pytest.xml
.\.venv\Scripts\python.exe tools/security_test_runner.py
cd frontend
npx playwright install chromium
npm run test:e2e
node tests/advanced.mjs
```

Các bài browser tạo tài khoản/tệp tổng hợp qua UI, thử Alice→Bob, package Python→WebCrypto, rewrap→Mallory, revoke→403, tampering/wrong key/AAD rejection, loading/error/empty states, tạo/xoay khóa, benchmark thật và responsive. E2E yêu cầu dữ liệu demo/key chưa bị thay thế. Pytest dùng SQLite file riêng trong thư mục tạm, không sửa database demo.

Từ root sau browser tests:

```powershell
.\.venv\Scripts\python.exe tools/verify_interop.py
powershell -ExecutionPolicy Bypass -File deployment/tls/make_tls.ps1
.\.venv\Scripts\python.exe tools/verify_tls.py
```

`verify_tls.py` xác minh chain/hostname với CA thật, Secure/HttpOnly cookie, CORS, independent HTTPS static client; không sửa trust store OS và không bỏ qua TLS verification. Nếu cert đã có, dùng `make_tls.ps1 -ReuseCA` khi cần phát hành lại leaf certificates.

Kết quả thực nghiệm và giới hạn xác minh được ghi tại [verification.md](docs/verification.md). Không tuyên bố triển khai 3 VM đã chạy: phiên làm việc này xác minh local, HTTPS và cấu hình triển khai; chưa khởi tạo ba máy ảo thật.

## Benchmark, demo data và reset

```powershell
.\.venv\Scripts\python.exe tools/generate_test_files.py
.\.venv\Scripts\python.exe tools/seed_demo.py
.\.venv\Scripts\python.exe tools/benchmark.py
```

Benchmark CLI ghi 45 phép đo thật vào DB và `artifacts/benchmarks/python-runs.{json,csv}`. Không seed số benchmark giả. Demo Admin chạy browser benchmark từ Đánh giá hiệu năng; chọn Python/WebCrypto riêng. CSV chứa từng run, môi trường, thời gian AES/RSA, throughput và overhead. [Phương pháp đo](docs/benchmark_methodology.md).

**Reset demo xóa dữ liệu development** (tài khoản, grants, ciphertext, audit/benchmark/lab records) và sinh lại key fixtures:

```powershell
.\scripts\stop.ps1
.\scripts\reset_demo.ps1
.\.venv\Scripts\python.exe tools/benchmark.py
.\.venv\Scripts\python.exe tools/security_test_runner.py
.\scripts\start.ps1
```

Sau reset, sign out các browser và import lại key fixture mới. Khóa cũ không khớp public keys mới. Tệp cũ đã tải không tự giải mã bằng key mới. `seed_demo.py` không reset nếu không truyền `--reset`; reset bị chặn ngoài local mode và storage mặc định.

[Demo guide 10–15 phút](docs/demo_guide.md) · [KB1–KB4](docs/security_scenarios.md).

## CLI độc lập trên trusted client

```powershell
.\.venv\Scripts\python.exe tools/vault_cli.py keygen --directory client-data/custom
.\.venv\Scripts\python.exe tools/vault_cli.py encrypt client-data/originals/Confidential_Report.txt --public-key client-data/bob/public.pem --user-id 2 --key-id 2 --output client-data/custom/report.svault
.\.venv\Scripts\python.exe tools/vault_cli.py decrypt client-data/custom/report.svault --private-key client-data/bob/private.encrypted.pem --output client-data/custom/restored.txt
```

Passphrase được hỏi bằng getpass, không đặt trong command-line/history. Decrypt chỉ mở output sau khi authentication và hash thành công, dùng exclusive creation để không ghi đè file sẵn có.

## Giới hạn bảo mật

- Đây là hệ thống lab có kiểm thử, chưa được audit/penetration test độc lập cho production.
- Client code/OS phải tin cậy; server không thể kiểm tra một upload có thật sự là ciphertext khi không có khóa.
- Metadata tên/kích thước/MIME/identities/thời gian lộ cho server. Không có chữ ký số xác thực người gửi; encrypted-manifest hash không chứng minh nguồn gốc. Hash đối chiếu đáng tin cậy phải nhận qua kênh độc lập.
- Revoke không thu hồi bản sao plaintext/ciphertext/keys đã tải; người vẫn được cấp quyền có thể chia sẻ lại.
- Giữ encrypted private keys cũ sau rotation; không có recovery/backdoor cho admin. Mất private key/passphrase có thể mất khả năng đọc dữ liệu.
- Auto-lock xóa tham chiếu client key sau 15 phút không thao tác; JavaScript GC không đảm bảo zeroization toàn bộ bộ nhớ.
- In-memory rate limiter, SQLite và quota check hiện phù hợp local/single-process lab, chưa dành cho workload nhiều worker/concurrent uploads lớn. API file pagination hiện ở client; audit xuất tối đa 2000 dòng theo query.
- Flask dev HTTPS server và static client server dành cho lab. Production cần WSGI/reverse proxy, shared limit store, backup/recovery, CSP/hardening và đánh giá triển khai riêng.

[Threat model chi tiết và nguồn kỹ thuật](docs/threat_model.md).

## Troubleshooting

| Vấn đề | Xử lý |
|---|---|
| PowerShell chặn script | Dùng lệnh `powershell -NoProfile -ExecutionPolicy Bypass -File ...` cho script trong repo; không cần thay policy toàn máy |
| Port 5000/5173 đã dùng | `scripts/stop.ps1` dừng process do start script quản lý; terminal chạy thủ công thì Ctrl+C đúng terminal |
| API disconnected | Xem runtime/logs; kiểm tra health, migration, .env; dùng đúng hostname/origin nhất quán |
| CSRF token không hợp lệ | Tải lại trang sau khi đổi user/reset; không dùng chung cookie giữa các origin không nhất quán |
| Web Crypto không có | Dùng localhost/127.0.0.1 trong local mode hoặc HTTPS được trust trong lab; HTTP IP LAN không là secure context |
| Login lab không giữ session | Dùng hostname cùng site như VM1 guide; kiểm tra cookie Secure/SameSite, credentials, CORS và certificate trust |
| Sai private key hoặc passphrase | Chọn đúng encrypted PKCS8/phiên bản; không gửi private key tới API; demo passphrase khác login password |
| Không decrypt sau key rotation/reset | Import đúng private key cũ gắn fingerprint của grant; key mới không thể tự unwrap dữ liệu cũ |
| OpenSSL tìm openssl.cnf của phần mềm khác | Dùng make_tls.ps1 (có config riêng); chỉ định -OpenSSL nếu cần |
| Không thấy benchmark | Chạy CLI hoặc Admin browser benchmark; chọn đúng runtime và workload filter |
| E2E cần browser | Cài `npx playwright install chromium`; đóng phiên demo đang thao tác để tránh thay đổi session/tài khoản trong lúc test |

Để cập nhật OpenAPI sau thay đổi routes: `python tools/export_openapi.py`. Để tạo migration mới: `python -m flask --app backend.run db migrate -m "description"`, review rồi `db upgrade`.
