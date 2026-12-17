# MASTER PROMPT — XÂY DỰNG HỆ THỐNG SECURE FILE VAULT

## 1. VAI TRÒ VÀ YÊU CẦU TỔNG QUÁT

Bạn là một Senior Full-Stack Software Engineer, Cybersecurity Engineer, Software Architect và Senior UI/UX Designer với kinh nghiệm xây dựng các ứng dụng bảo mật dữ liệu.

Hãy thiết kế, lập trình và hoàn thiện toàn bộ đồ án:

**XÂY DỰNG VÀ ĐÁNH GIÁ GIẢI PHÁP BẢO VỆ TỆP TIN KHI LƯU TRỮ VÀ TRUYỀN TẢI BẰNG MÃ HÓA LAI AES-GCM VÀ RSA-OAEP**

Tên hệ thống đề xuất: **SecureVault — Intelligent Secure File Protection Platform**.

Đây phải là một ứng dụng hoạt động thực tế, có thể chạy và demo trên máy local, phục vụ đồ án chuyên ngành Công nghệ thông tin thuộc lĩnh vực Security Engineering & Data Protection.

### Các yêu cầu bắt buộc

- Xây dựng toàn bộ mã nguồn Frontend, Backend, Database và các module bảo mật.
- Mã hóa tệp tại phía người dùng trước khi gửi lên máy chủ.
- Máy chủ chỉ lưu dữ liệu đã mã hóa, không lưu nội dung gốc hoặc khóa bí mật.
- Sử dụng AES-256-GCM kết hợp RSA-OAEP/SHA-256.
- Có quản lý người dùng, xác thực và phân quyền.
- Có gửi tệp, nhận tệp, tải xuống và giải mã.
- Có hệ thống audit log, kiểm thử bảo mật và benchmark.
- Có dữ liệu demo thực tế để trình bày các chức năng.
- Có dashboard hiện đại với biểu đồ và số liệu thật.
- Có các màn hình mô phỏng bốn kịch bản bảo mật trong đề cương.
- Có môi trường mô phỏng 3 máy ảo.
- Có unit test, integration test và tài liệu hướng dẫn chạy.

**Đặc biệt quan trọng:** Giao diện phải đạt chất lượng cao như một sản phẩm SaaS về Cybersecurity, không phải giao diện đồ án sinh viên đơn giản.

Không được tạo giao diện sơ sài, thiếu chức năng, chỉ có dữ liệu giả hoặc các nút bấm không hoạt động.

---

## 2. CÔNG NGHỆ SỬ DỤNG

### Backend

- Python 3.11+
- Flask
- Flask-SQLAlchemy
- Flask-Migrate
- Flask-Login hoặc cơ chế session authentication an toàn tương đương
- SQLite
- Python cryptography
- OpenSSL
- RESTful API
- Pytest
- Marshmallow hoặc Pydantic cho validation nếu cần

### Frontend

Ưu tiên sử dụng:

- React + TypeScript
- Vite
- Tailwind CSS
- shadcn/ui
- Lucide React
- Motion / Framer Motion
- Recharts
- React Router
- TanStack Query
- React Hook Form + Zod
- Web Crypto API cho mã hóa và giải mã trực tiếp trong trình duyệt

Có thể bổ sung GSAP hoặc Three.js để làm một số animation đặc sắc nhưng không làm giảm hiệu năng.

**Lưu ý về kiến trúc:** Backend vẫn phải dùng Python/Flask đúng đề cương. React chỉ đảm nhiệm giao diện và Web Crypto API xử lý mã hóa tại máy người dùng. Thư viện Python cryptography được sử dụng trong bộ kiểm thử độc lập, công cụ mã hóa dòng lệnh và benchmark để kiểm chứng tính tương thích.

### Cách chạy

- Ưu tiên chạy trên Windows bằng PowerShell.
- Không bắt buộc Docker.
- Phải có chế độ chạy tất cả thành phần trên một máy để demo nhanh.
- Đồng thời cung cấp hướng dẫn triển khai trên 3 VM theo đề cương.
- Toàn bộ phụ thuộc và biến môi trường phải có hướng dẫn cài đặt.
- Không yêu cầu dịch vụ cloud trả phí.

---

# 3. THIẾT KẾ KIẾN TRÚC HỆ THỐNG

Triển khai dựa trên kiến trúc 3 máy ảo trong mạng nội bộ Host-only `192.168.56.0/24`.

### VM1 — Sender / Client

IP: `192.168.56.11`

Nhiệm vụ:

- Đăng nhập.
- Xem danh sách người nhận.
- Tra cứu người nhận và khóa công khai đang hoạt động bằng username qua backend.
- Chọn và tải tệp từ máy cá nhân.
- Sinh khóa AES ngẫu nhiên.
- Mã hóa nội dung tệp bằng AES-256-GCM.
- Bọc khóa AES bằng RSA-OAEP.
- Chỉ gửi bản mã và thông tin cần thiết đến VM2.
- Xem tình trạng gửi tệp.

### VM2 — Storage & Application Server

IP: `192.168.56.12`

Nhiệm vụ:

- Chạy Flask REST API.
- Quản lý tài khoản và xác thực.
- Quản lý quyền sở hữu và quyền nhận tệp.
- Lưu metadata và bản mã.
- Quản lý khóa công khai.
- Ghi audit log.
- Kiểm soát truy cập.
- Cung cấp API qua HTTPS.
- Không chứa RSA private key hoặc AES plaintext key.
- Không giải mã tệp.

### VM3 — Receiver / Key Service

IP: `192.168.56.13`

Nhiệm vụ:

- Tạo và quản lý cặp khóa RSA.
- Giữ khóa bí mật được mã hóa bằng mật khẩu tại môi trường máy nhận.
- Đăng ký khóa công khai với VM2.
- Đăng nhập vào hệ thống.
- Nhận danh sách tệp được chia sẻ.
- Tải bản mã và khóa phiên đã bọc.
- Mở khóa RSA private key bằng mật khẩu.
- Giải mã khóa AES và nội dung tệp tại máy nhận.
- Kiểm tra tính toàn vẹn và khôi phục tệp.

Khóa bí mật không được gửi đến VM2. Giao diện của máy nhận phải được phục vụ từ thành phần client độc lập với VM2, không tải mã JavaScript xử lý khóa bí mật từ máy chủ lưu trữ không tin cậy.

Trong môi trường development có thể chạy các thành phần trên một máy, sử dụng các cổng khác nhau hoặc browser profile riêng.

Tạo sơ đồ kiến trúc hệ thống bằng Mermaid và SVG để hiển thị trong website cũng như tài liệu.

---

# 4. THIẾT KẾ GIAO DIỆN — ƯU TIÊN RẤT CAO

Đây là một trong những yêu cầu quan trọng nhất.

Tôi muốn website có cảm giác như sản phẩm bảo mật cao cấp của một công ty công nghệ quốc tế.

## 4.1. Design concept

Phong cách:

**Premium Cybersecurity SaaS + Futuristic Minimalism + High-End Dashboard**

Định hướng thiết kế:

- Dark mode làm chủ đạo.
- Deep navy / midnight blue.
- Electric blue, violet và cyan làm màu nhấn.
- Glassmorphism tinh tế.
- Gradient nhiều lớp.
- Soft glow.
- Card bo góc đẹp.
- Shadow nhẹ, chiều sâu tốt.
- Typography hiện đại.
- Icon thống nhất.
- Bố cục có khoảng trắng hợp lý.
- Các thành phần có sự nhất quán trên toàn bộ website.

Màu sắc tham khảo:

| Thành phần | Màu |
|---|---|
| Background | #080D18 |
| Surface | #101827 |
| Card | #151E30 |
| Primary | #6D5EF9 |
| Accent | #37DDFF |
| Success | #22C55E |
| Warning | #F59E0B |
| Danger | #EF4444 |

Font đề xuất: Inter + Space Grotesk.

Hỗ trợ Dark/Light mode, mặc định Dark.

## 4.2. Animation và hiệu ứng

Ứng dụng phải có animation đẹp nhưng chuyên nghiệp.

Yêu cầu:

- Animated background với gradient chuyển động nhẹ.
- Floating particles hoặc animated network nodes.
- Smooth page transitions.
- Staggered reveal animation cho dashboard cards.
- Hover interaction có chiều sâu.
- Animated sidebar.
- Animated progress indicator khi mã hóa.
- Skeleton loading.
- Toast notification.
- Modal có transition.
- Animated counters dựa trên dữ liệu thật.
- Chart transitions.
- Smooth expand/collapse.
- Drag & drop feedback.
- Animation thể hiện quá trình biến plaintext thành ciphertext.
- Animation thể hiện đường truyền dữ liệu từ Sender → Server → Receiver.

Không dùng animation nặng gây giật lag.

Hỗ trợ `prefers-reduced-motion`.

## 4.3. Responsive

Thiết kế tối ưu cho:

- Desktop 1920×1080.
- Laptop 1366×768.
- Tablet.
- Mobile.

Ưu tiên trải nghiệm Desktop vì hệ thống phục vụ demo đồ án.

Không để tràn bảng, vỡ layout hoặc chữ bị cắt.

---

# 5. DANH SÁCH MÀN HÌNH BẮT BUỘC

## 5.1. Landing Page

Xây dựng trang giới thiệu với hiệu ứng cao cấp.

Hero section:

**Secure Your Files. Protect Your Digital World.**

Subheading:

**Advanced End-to-End File Protection Powered by AES-256-GCM & RSA-OAEP.**

Thành phần:

- Animated secure vault hoặc shield 3D.
- Minh họa tệp đi qua quá trình mã hóa.
- Nút Get Started.
- Nút Explore Architecture.
- Các thẻ AES-256-GCM, RSA-3072, TLS.
- How It Works gồm 4 bước.
- Security architecture visualization.
- Feature showcase.
- Technology stack.
- Footer.

Không dùng số liệu người dùng, lượt truyền tệp hoặc hiệu năng giả để quảng bá. Nếu là dữ liệu demo, phải gắn nhãn Demo.

## 5.2. Authentication

Có các trang:

- Login.
- Register.
- Logout.
- Change Password.
- Account Settings.

Yêu cầu:

- Form validation.
- Thông báo lỗi rõ ràng.
- Show/hide password.
- Password strength.
- Loading state.
- Rate limiting.
- Hash mật khẩu an toàn bằng Argon2id hoặc thuật toán được khuyến nghị tương đương.
- Session cookie HttpOnly, Secure và SameSite phù hợp.
- CSRF protection cho thao tác thay đổi dữ liệu.

Không lưu token đăng nhập hoặc khóa bí mật dạng plaintext trong localStorage.

## 5.3. Main Dashboard

Sidebar gồm:

1. Overview
2. Encrypt & Upload
3. My Files
4. Shared With Me
5. Shared By Me
6. Key Management
7. Security Lab
8. Audit Logs
9. Performance Analytics
10. System Architecture
11. Settings

Topbar:

- Global search.
- Notification center.
- Theme switcher.
- User avatar.
- System connection status.

Dashboard có:

- Total Encrypted Files.
- Total Storage Usage.
- Shared Files.
- Security Events.
- Recent Activity.
- File Upload Trends.
- File Type Distribution.
- Security Operations Timeline.
- Encryption Activity.

Dữ liệu phải lấy từ API/Database, không hardcode số liệu.

## 5.4. Encrypt & Upload

Đây là chức năng trung tâm.

Thiết kế khu vực upload kéo thả lớn, đẹp, có animation.

Chức năng:

- Chọn tệp.
- Drag & drop.
- Hiển thị tên, kích thước, định dạng.
- Kiểm tra giới hạn 50 MB.
- Chọn người nhận.
- Hiển thị thông tin tài khoản được backend tra cứu từ username.
- Chọn người nhận bằng username; backend tra cứu tài khoản và khóa công khai đang hoạt động, đồng thời kiểm tra lại liên kết user/key khi upload hoặc share. Luồng này tin cậy backend phân phối đúng khóa, không xác minh fingerprint qua kênh độc lập.
- Cho phép hủy trước khi gửi.
- Mã hóa bằng AES-GCM tại client.
- Bọc khóa AES bằng RSA-OAEP.
- Upload bản mã qua HTTPS.
- Hiển thị tiến độ thực tế theo từng giai đoạn.
- Thông báo hoàn thành.
- Xem thông tin kỹ thuật của gói bản mã.

Tạo animation mô phỏng:

Original File → AES Encryption → RSA Key Wrapping → Secure Transfer → Encrypted Storage.

Giao diện phải hiển thị rõ:

- Original size.
- Encrypted size.
- Encryption time.
- Upload time.
- Recipient.
- Algorithm.
- File ID.
- Status.

Không sử dụng progress giả.

## 5.5. My Files / Shared Files

Danh sách tệp hiển thị dạng table và card view.

Có:

- Search.
- Sort.
- Filter.
- Pagination.
- File type.
- File size.
- Owner.
- Recipient.
- Upload date.
- Encryption status.
- Actions.

Các thao tác:

- View details.
- Download encrypted package.
- Download & decrypt nếu có quyền và khóa hợp lệ.
- Share với người nhận mới bằng cách bọc lại khóa phiên ở client có quyền giải mã.
- Revoke future server access.
- Delete file nếu là chủ sở hữu.
- View activity history.

Lưu ý: Thu hồi quyền truy cập máy chủ không thể thu hồi bản mã hoặc khóa mà người nhận đã tải về trước đó. Website phải giải thích đúng giới hạn này.

## 5.6. File Decryption

Quy trình:

1. Người nhận đăng nhập.
2. Chọn tệp được chia sẻ.
3. Tải bản mã và wrapped AES key.
4. Nạp RSA private key được bảo vệ bằng mật khẩu.
5. Giải mã AES key với RSA-OAEP.
6. Giải mã tệp bằng AES-GCM.
7. Xác minh authentication tag.
8. Kiểm tra SHA-256 của tệp khôi phục so với bản gốc đã được xác minh tại client, khi có dữ liệu đối chiếu đáng tin cậy.
9. Cho phép lưu tệp về máy.

Giao diện hiển thị:

- Decryption progress.
- Key validation.
- Integrity verification.
- Decryption time.
- Success/failure status.

Nếu sai khóa hoặc tag không hợp lệ:

- Hiển thị lỗi dễ hiểu.
- Không tạo tệp đầu ra hợp lệ.
- Không hiển thị một phần plaintext.
- Ghi log sự kiện không chứa khóa hoặc nội dung bí mật.

## 5.7. Key Management

Thiết kế giao diện như một Security Key Center chuyên nghiệp.

Chức năng:

- Generate RSA-3072 key pair.
- Export public key.
- Export private key đã mã hóa bằng passphrase.
- Import encrypted private key.
- Hiển thị SHA-256 public key fingerprint.
- Đăng ký public key.
- Xem danh sách khóa công khai đã xác minh.
- Key version.
- Key creation date.
- Key status.
- Key rotation.
- Key verification warning.

Các nguyên tắc bắt buộc:

- Private key chỉ được sinh và xử lý tại client được tin cậy.
- Private key phải được mã hóa bằng passphrase trước khi lưu/xuất.
- Không upload private key lên máy chủ.
- Không lưu private key dạng plaintext trong database, log hoặc trình duyệt.
- Không tự động tin tưởng khóa công khai khi có thay đổi.
- Khi luân chuyển khóa, giữ khả năng giải mã dữ liệu cũ thông qua khóa cũ được quản lý an toàn; không được tuyên bố khóa mới tự giải mã được dữ liệu đã bọc bằng khóa cũ.

---

# 6. TRIỂN KHAI THUẬT TOÁN MÃ HÓA

## 6.1. AES-256-GCM

- AES key length: 256 bit.
- Nonce length: 96 bit.
- Authentication tag: 128 bit.
- Mỗi tệp sử dụng một AES key ngẫu nhiên riêng.
- Không tái sử dụng tổ hợp key + nonce.
- Sử dụng bộ sinh số ngẫu nhiên an toàn.
- Hỗ trợ AAD chứa file ID và protocol version ở định dạng chuẩn hóa.
- Xác minh tag trước khi chấp nhận plaintext.

## 6.2. RSA-OAEP

- RSA key size: 3072 bit.
- Padding: OAEP.
- Hash: SHA-256.
- MGF1: SHA-256.
- Public key: SPKI/PEM.
- Private key: PKCS#8 được bảo vệ bằng passphrase.

RSA chỉ mã hóa khóa AES phiên, không mã hóa toàn bộ tệp.

## 6.3. Encryption package

Định nghĩa một package format có phiên bản rõ ràng:

- package_version
- file_id
- original_filename
- mime_type
- original_size
- encrypted_size
- algorithm
- nonce
- authentication_tag
- aad
- ciphertext
- wrapped_keys
- recipient_public_key_fingerprints
- created_at

Chọn một quy ước mã hóa thống nhất giữa Web Crypto API và Python cryptography.

Cần xác định rõ tag được lưu riêng hay gắn cuối ciphertext, tránh lỗi tương thích.

Trường metadata nào không được mã hóa phải được đánh dấu rõ là có thể bị lộ.

Không lưu SHA-256 plaintext công khai tại server nếu nó có thể làm lộ thông tin về nội dung tệp. Thông tin kiểm chứng tệp gốc nên được bảo vệ hoặc lưu tại client đáng tin cậy.

---

# 7. DATABASE — THIẾT KẾ ĐẦY ĐỦ

Sử dụng SQLite và SQLAlchemy.

Các bảng đề xuất:

### users

- id
- username
- full_name
- email
- password_hash
- role
- status
- created_at
- last_login

### public_keys

- id
- user_id
- key_version
- public_key_pem
- fingerprint_sha256
- status
- created_at
- revoked_at

### encrypted_files

- id
- owner_id
- original_filename
- mime_type
- original_size
- encrypted_size
- storage_path
- nonce
- authentication_tag
- aad_version
- ciphertext_sha256
- created_at
- updated_at
- status

### file_recipients

- id
- file_id
- recipient_id
- public_key_id
- wrapped_aes_key
- permission
- granted_at
- revoked_at

### audit_logs

- id
- actor_id
- action
- resource_type
- resource_id
- ip_address
- result
- event_time
- details_json

### benchmark_runs

- id
- file_size
- algorithm
- encryption_time_ms
- decryption_time_ms
- throughput_mbps
- storage_overhead_bytes
- run_number
- environment_info
- created_at

### security_test_runs

- id
- scenario_code
- executed_at
- expected_result
- actual_result
- status
- evidence_path

Có thể tạo thêm các bảng phục vụ session, notification và key history.

Yêu cầu:

- Primary key và foreign key đầy đủ.
- Index hợp lý.
- Constraints.
- Migration.
- Không lưu dữ liệu nhạy cảm không cần thiết.
- Không dùng database in-memory để thay thế dữ liệu thật.
- Có ERD Mermaid.

---

# 8. BACKEND API

Thiết kế REST API nhất quán, có validation, phân quyền và error handling.

Các nhóm endpoint:

### Authentication

- POST /api/auth/register
- POST /api/auth/login
- POST /api/auth/logout
- GET /api/auth/me
- PUT /api/auth/password

### Directory

- GET /api/users
- GET /api/users/:username/recipient

### Keys

- POST /api/keys/public
- GET /api/keys/me
- GET /api/keys/users/:id
- POST /api/keys/rotate
- GET /api/keys/fingerprint/:id

### Files

- POST /api/files/upload
- GET /api/files
- GET /api/files/:id
- GET /api/files/:id/download
- DELETE /api/files/:id
- POST /api/files/:id/share
- POST /api/files/:id/revoke
- GET /api/files/:id/activity

### Dashboard

- GET /api/dashboard/overview
- GET /api/dashboard/activity
- GET /api/dashboard/storage
- GET /api/dashboard/charts

### Security

- GET /api/security/audit-logs
- GET /api/security/events
- POST /api/security/scenarios/:id/run
- GET /api/security/scenarios/:id/results

### Benchmark

- POST /api/benchmarks/run
- GET /api/benchmarks
- GET /api/benchmarks/:id
- GET /api/benchmarks/export

Nếu dùng cơ chế API khác, phải giữ đủ các chức năng tương đương và giải thích lựa chọn.

Quy tắc:

- HTTP 401 khi chưa xác thực.
- HTTP 403 khi đã xác thực nhưng không có quyền.
- HTTP 404 khi tài nguyên không tồn tại.
- HTTP 400/422 khi dữ liệu không hợp lệ.
- Không trả stack trace cho người dùng.
- Không ghi khóa bí mật vào log.
- Kiểm tra phân quyền ở từng truy vấn tài nguyên, không chỉ ở giao diện.
- Bảo vệ chống path traversal.
- Giới hạn dung lượng upload.
- CORS whitelist.
- CSRF protection nếu dùng cookie session.
- Rate limiting.
- HTTPS bắt buộc ngoài chế độ local development được giới hạn rõ ràng.
- Có tài liệu OpenAPI/Swagger.

---

# 9. SECURITY LAB — KỊCH BẢN THỰC NGHIỆM

Đây là màn hình rất quan trọng khi bảo vệ đồ án.

Thiết kế riêng một **Interactive Security Laboratory**.

Giao diện có:

- Danh sách kịch bản.
- Mô tả mục tiêu.
- Before.
- Security Control.
- After.
- Run Test.
- Test Result.
- Technical Evidence.
- Download Evidence.

Mỗi kịch bản được chạy trên dữ liệu mô phỏng riêng, có khả năng reset, không phá hủy dữ liệu người dùng thật.

## KB1 — Unauthorized Storage Inspection

Mô phỏng đọc trộm dữ liệu lưu trên VM2.

Before: Tệp không mã hóa có thể bị đọc trực tiếp trong một baseline minh họa tách biệt.

Security Control: AES-256-GCM tại máy gửi.

After:

- Tệp lưu trên server là ciphertext.
- Không thể đọc nội dung gốc từ kho lưu trữ.
- Người sở hữu khóa hợp lệ vẫn giải mã được.

Bằng chứng:

- Raw ciphertext.
- File information.
- SHA-256 verification sau khi khôi phục.
- Kết quả thực nghiệm.

## KB2 — Ciphertext Tampering

Mô phỏng chỉnh sửa một byte ciphertext hoặc authentication tag trong bản sao kiểm thử.

After:

- AES-GCM authentication thất bại.
- Không cho phép giải mã thành công.
- Không xuất plaintext.
- Có thông báo và log.

Bằng chứng:

- Modified byte offset.
- Verification error.
- Test status.

## KB3 — Unauthorized File Access

Dùng tài khoản khác thử tải tệp không được cấp quyền.

Security Control:

- Authentication.
- Authorization.
- File permission.

After:

- HTTP 403.
- Không trả nội dung tệp.
- Audit log ghi nhận yêu cầu bị từ chối.

Bằng chứng:

- HTTP status.
- Response.
- Audit event.

## KB4 — Wrong RSA Private Key

Sử dụng một RSA private key khác để thử mở khóa AES phiên.

After:

- RSA-OAEP unwrap thất bại.
- Không thể khôi phục AES key.
- Không giải mã được tệp.

Bằng chứng:

- Key fingerprint.
- Unwrap error.
- Test result.

### Bảng kết quả

| Scenario | Expected | Actual | Result |
|---|---|---|---|
| KB1 | Plaintext không lộ từ kho lưu trữ | Kết quả thực tế | Pass/Fail |
| KB2 | GCM từ chối dữ liệu bị sửa | Kết quả thực tế | Pass/Fail |
| KB3 | HTTP 403 | Kết quả thực tế | Pass/Fail |
| KB4 | RSA unwrap thất bại | Kết quả thực tế | Pass/Fail |

Các kết quả phải đến từ test thực tế. Không mặc định tất cả Pass.

Thêm biểu đồ và animation minh họa từng bước kiểm thử.

---

# 10. PERFORMANCE BENCHMARK

Xây dựng module benchmark có khả năng tạo và đo dữ liệu thực tế.

### Dung lượng kiểm thử

- 1 MB
- 10 MB
- 50 MB

### Loại tệp

- TXT
- PDF
- Binary

### Phép đo

- AES encryption time.
- AES decryption time.
- RSA key wrapping time.
- RSA key unwrapping time.
- Throughput MB/s.
- Ciphertext storage overhead.
- End-to-end processing time.

Mỗi phép thử chạy tối thiểu 5 lần.

Lưu:

- Run number.
- File size.
- Algorithm.
- Hardware/VM environment.
- Processing time.
- Throughput.
- Timestamp.

Tính:

- Median.
- Min.
- Max.
- Mean nếu cần.
- Standard deviation nếu phù hợp.

Hiển thị:

- Bar chart.
- Line chart.
- Performance comparison.
- Metric cards.
- Detailed result table.

Có chức năng export CSV.

Tách riêng benchmark Python cryptography trong môi trường kiểm soát và phép đo bằng Web Crypto API nếu triển khai cả hai. Không gộp các kết quả khác môi trường thành một phép so sánh trực tiếp nếu không giải thích.

**Không tạo số liệu benchmark giả.** Nếu chưa chạy phép đo, UI hiển thị chưa có kết quả.

---

# 11. DỮ LIỆU DEMO

Tạo script `seed_demo.py` và `generate_test_files.py`.

Phải có dữ liệu thực tế phục vụ demo end-to-end.

### Demo accounts

- Alice — Sender.
- Bob — Receiver.
- Mallory — Unauthorized User.
- Demo Admin — quản lý hệ thống và xem audit log, không có quyền giải mã nội dung người dùng.

Sử dụng địa chỉ email giả dưới tên miền `.example` hoặc `.test`.

Tạo mật khẩu demo đủ mạnh, chỉ lưu thông tin đăng nhập mẫu trong tài liệu development. Không dùng các thông tin này cho production.

### Demo keys

- Keypair hợp lệ cho Bob.
- Một keypair không hợp lệ để kiểm thử KB4.
- Public key fingerprints.
- Private key demo được mã hóa bằng passphrase và chỉ đặt trong khu vực dữ liệu client/VM3, không nằm trong thư mục server.

### Demo files

Sinh các tệp giả lập:

- Confidential_Report.txt
- Internal_Contract.pdf
- Project_Proposal.pdf
- Finance_Overview.csv
- Research_Data.bin
- Demo_1MB.bin
- Demo_10MB.bin
- Demo_50MB.bin

Các tài liệu phải dùng nội dung giả lập, không chứa thông tin cá nhân thật.

Tạo ít nhất 6 file package đã mã hóa hợp lệ có thể thực sự giải mã bằng khóa demo.

Tạo dữ liệu quyền chia sẻ, audit log và lịch sử upload.

Không seed các kết quả benchmark chưa được đo thực tế thành số liệu thật.

### Demo flow bắt buộc

Alice đăng nhập → chọn tệp → nhập username Bob → backend tra cứu khóa đang hoạt động → mã hóa → upload → Bob đăng nhập → tải bản mã → dùng khóa bí mật → giải mã → khôi phục tệp.

Mallory đăng nhập → thử tải tệp không được chia sẻ → server trả HTTP 403.

Phải có nút hoặc script Reset Demo Data để quay lại trạng thái ban đầu.

---

# 12. UI CHO AUDIT LOGS VÀ ANALYTICS

### Audit Logs

Hiển thị:

- Timestamp.
- User.
- Action.
- Resource.
- IP.
- Result.
- Event details.

Có filter theo:

- Date.
- User.
- Action.
- Success/Failure.

Cho phép xuất CSV và JSON.

Không hiển thị AES key, RSA private key, mật khẩu hoặc nội dung tệp trong log.

### Security Analytics

Xây dashboard có:

- Failed access attempts.
- Successful decryptions.
- File sharing activity.
- Tampering detection events.
- Authentication events.
- Security lab results.

Số liệu lấy từ database hoặc kết quả kiểm thử, không hardcode.

Có thể bổ sung timeline và heatmap nếu giúp ích cho việc phân tích.

---

# 13. CẤU TRÚC PROJECT

Tổ chức mã nguồn rõ ràng và dễ bảo trì.

Gợi ý:

securevault/

- backend/
  - app/
  - api/
  - models/
  - services/
  - security/
  - repositories/
  - schemas/
  - migrations/
  - tests/
  - config/
  - requirements.txt
- frontend/
  - src/
    - components/
    - pages/
    - layouts/
    - hooks/
    - services/
    - crypto/
    - animations/
    - charts/
    - contexts/
    - types/
  - package.json
- tools/
  - seed_demo.py
  - generate_test_files.py
  - benchmark.py
  - security_test_runner.py
- deployment/
  - vm1/
  - vm2/
  - vm3/
  - tls/
- docs/
  - architecture.md
  - database.md
  - api.md
  - threat_model.md
  - security_scenarios.md
  - benchmark_methodology.md
  - demo_guide.md
- scripts/
  - setup.ps1
  - start.ps1
  - reset_demo.ps1
  - run_tests.ps1
- .env.example
- README.md

Có thể điều chỉnh cấu trúc nếu có lý do kỹ thuật hợp lý nhưng phải giữ phân tách rõ các thành phần.

---

# 14. KIỂM THỬ TỰ ĐỘNG

Viết unit test, integration test và end-to-end test cho các luồng chính.

Bắt buộc kiểm thử:

1. Tạo AES key đúng 256 bit.
2. Mã hóa/giải mã AES-GCM thành công.
3. RSA-OAEP wrap/unwrap thành công.
4. Sai RSA private key bị từ chối.
5. Sửa ciphertext bị phát hiện.
6. Sửa authentication tag bị phát hiện.
7. AAD không khớp gây lỗi xác thực.
8. File hợp lệ được khôi phục chính xác.
9. SHA-256 trước và sau trùng nhau.
10. Upload khi chưa đăng nhập bị từ chối.
11. Truy cập file không có quyền bị từ chối.
12. Người có quyền tải đúng bản mã.
13. Không có plaintext hoặc private key trên VM2.
14. API xử lý file ID không hợp lệ.
15. API xử lý upload quá 50 MB.
16. Audit log ghi nhận đúng thao tác.
17. Export benchmark CSV hoạt động.
18. Toàn bộ quy trình Alice → Bob hoạt động.
19. Key rotation không phá hỏng khả năng giải mã dữ liệu cũ khi còn khóa phù hợp.
20. Giao diện có loading, error và empty state đúng.

Mỗi phép thử cần kết quả Pass/Fail thật.

Không được thay test thực tế bằng ảnh minh họa hoặc kết quả hardcode.

---

# 15. SECURITY REQUIREMENTS

Áp dụng các nguyên tắc bảo mật phù hợp với NIST, OWASP và các RFC liên quan.

Yêu cầu:

- Không hardcode secret.
- Không lưu plaintext file trên server.
- Không lưu private key trên server.
- Không log dữ liệu nhạy cảm.
- Không dùng AES-ECB.
- Không dùng RSA PKCS#1 v1.5 encryption.
- Không tái sử dụng key + nonce của AES-GCM.
- Không bỏ qua xác thực TLS trong production.
- Không dùng CORS wildcard khi có credentials.
- Kiểm soát phân quyền ở backend.
- Không tin tưởng file metadata từ client.
- Không cho phép path traversal.
- Không có backdoor cho admin giải mã tệp.
- Có giới hạn dung lượng và tốc độ API.
- Sử dụng secure random.
- Có kiểm tra nhất quán liên kết tài khoản/khóa công khai tại backend; không xác minh fingerprint qua kênh độc lập trong luồng gửi.
- Có chính sách key management rõ ràng.
- Không tiết lộ lỗi mật mã chi tiết cho người dùng cuối.
- Phân biệt lỗi thân thiện trên UI và bằng chứng kỹ thuật được bảo vệ.

Đối với browser key storage: khóa RSA private chỉ được nạp vào phiên client khi cần, được xuất/lưu dưới dạng mã hóa bằng passphrase. Không lưu bản rõ trong localStorage hoặc IndexedDB.

---

# 16. TRIỂN KHAI HTTPS/TLS

Dùng OpenSSL tạo chứng chỉ phù hợp cho mạng lab hoặc localhost.

Cung cấp:

- Script tạo chứng chỉ.
- Hướng dẫn thêm CA thử nghiệm vào trust store nếu cần.
- Flask HTTPS configuration hoặc reverse proxy phù hợp.
- Mô tả luồng truyền dữ liệu qua TLS.
- Hướng dẫn xác minh chứng chỉ.
- Cách tránh lỗi mixed content và CORS.

Tài liệu phải nêu rõ chứng chỉ tự ký chỉ dành cho môi trường lab.

Không hướng dẫn tắt xác minh TLS để chạy ứng dụng.

---

# 17. CHẤT LƯỢNG GIAO DIỆN

Trước khi hoàn thành, rà soát toàn bộ UI.

Yêu cầu:

- Không có nút bấm vô tác dụng.
- Không có navigation chết.
- Không có trang để trống.
- Không có nội dung placeholder kiểu Lorem Ipsum.
- Không có biểu đồ với dữ liệu không rõ nguồn.
- Không có lỗi TypeScript.
- Không có lỗi build.
- Không có console error nghiêm trọng.
- Không có responsive overflow.
- Không có animation bị giật hoặc che nội dung.
- Font, spacing, button và form thống nhất.
- Tất cả API phải kết nối với frontend thật.
- Mọi thao tác cần có feedback.
- Giao diện cần có loading, empty, success, failure states.

Ưu tiên chất lượng tổng thể hơn việc bổ sung quá nhiều hiệu ứng không cần thiết.

Hãy tạo cảm giác **WOW** ngay từ Landing Page và Dashboard.

Người xem cần cảm nhận được đây là một nền tảng bảo vệ dữ liệu có thiết kế sản phẩm chuyên nghiệp, không phải một bài demo HTML thông thường.

---

# 18. TÀI LIỆU VÀ DEMO

Tạo README.md đầy đủ bằng tiếng Việt.

Nội dung:

1. Giới thiệu đề tài.
2. Công nghệ sử dụng.
3. Kiến trúc hệ thống.
4. Sơ đồ 3 VM.
5. Sơ đồ luồng mã hóa.
6. Sơ đồ giải mã.
7. Database ERD.
8. Hướng dẫn cài đặt.
9. Hướng dẫn chạy local trên Windows.
10. Hướng dẫn triển khai 3 VM.
11. Cách tạo dữ liệu demo.
12. Cách dùng tài khoản demo.
13. Cách chạy 4 kịch bản bảo mật.
14. Cách chạy benchmark.
15. Cách chạy unit test.
16. Danh sách API.
17. Giới hạn bảo mật.
18. Troubleshooting.

Ngoài ra tạo `demo_guide.md` hướng dẫn demo đồ án khoảng 10–15 phút.

Thứ tự đề xuất:

- Giới thiệu giao diện.
- Đăng nhập.
- Xem kiến trúc bảo mật.
- Tạo/xác minh khóa.
- Alice mã hóa tệp.
- Upload bản mã.
- Kiểm tra storage server không có plaintext.
- Bob nhận và giải mã.
- Demo Mallory bị chặn.
- Chạy KB1–KB4.
- Chạy benchmark.
- Tổng kết kết quả.

---

# 19. QUY TRÌNH THỰC HIỆN CHO AI

Bạn phải triển khai dự án theo thứ tự logic:

### Phase 1 — Analysis & Architecture

- Phân tích yêu cầu.
- Xác định trust boundaries.
- Thiết kế kiến trúc.
- Thiết kế database.
- Thiết kế encryption package.
- Xác định API contract.

### Phase 2 — Backend Foundation

- Khởi tạo Flask.
- Database models.
- Migrations.
- Authentication.
- Authorization.
- Public key management.
- File storage API.
- Audit logging.

### Phase 3 — Cryptographic Engine

- AES-GCM.
- RSA-OAEP.
- Package serialization.
- Key import/export.
- Fingerprint verification.
- Encryption/decryption tests.

### Phase 4 — Frontend & UI/UX

- Design system.
- Landing Page.
- Authentication UI.
- Dashboard.
- File Manager.
- Upload/Encryption.
- Decryption.
- Key Management.
- Analytics.

### Phase 5 — Security Laboratory

- KB1.
- KB2.
- KB3.
- KB4.
- Evidence collection.

### Phase 6 — Benchmark & Data

- Data generators.
- Demo accounts and keys.
- Encrypted demo files.
- Benchmark runner.
- CSV export.
- Performance charts.

### Phase 7 — Testing & Refinement

- Unit tests.
- Integration tests.
- End-to-end flow.
- UI polish.
- Responsive fixes.
- Error handling.
- README.
- Demo guide.

Sau mỗi phase, kiểm tra và sửa lỗi trước khi chuyển sang phase tiếp theo.

Không dừng lại ở việc viết tài liệu hoặc tạo skeleton.

---

# 20. TIÊU CHÍ NGHIỆM THU CUỐI CÙNG

Dự án chỉ được coi là hoàn thành nếu đáp ứng các điều kiện:

**Chức năng**

- Người dùng đăng ký và đăng nhập được.
- Tạo và quản lý khóa RSA được.
- Mã hóa tệp bằng AES-GCM được.
- Bọc khóa AES bằng RSA-OAEP được.
- Upload chỉ bản mã lên server.
- Chia sẻ tệp theo quyền.
- Người nhận giải mã được tệp.
- Khôi phục tệp đúng SHA-256 trong bộ kiểm thử.
- Người không có quyền nhận HTTP 403.
- Audit log hoạt động.

**Bảo mật**

- Bốn kịch bản KB1–KB4 có thể chạy.
- Có bằng chứng kỹ thuật thật.
- Không tồn tại private key tại VM2.
- Không lưu plaintext tại VM2.
- Không dùng cơ chế mã hóa giả lập.

**Hiệu năng**

- Chạy benchmark 1/10/50 MB.
- Mỗi cấu hình tối thiểu 5 lần.
- Có thời gian thực tế.
- Có throughput.
- Có CSV.
- Có chart.
- Có thông tin môi trường đo.

**Giao diện**

- Đủ các trang.
- Dashboard lấy dữ liệu thật.
- Animation mượt.
- Responsive.
- UI chuyên nghiệp.
- Không có chức năng giả.

**Kỹ thuật**

- Chạy local được.
- Có thể triển khai 3 VM.
- Có hướng dẫn cài đặt.
- Có database migration.
- Có seed demo.
- Có automated tests.
- Không có lỗi build nghiêm trọng.

---

# 21. YÊU CẦU CUỐI CÙNG

Hãy bắt đầu xây dựng dự án hoàn chỉnh ngay trong workspace hiện tại.

Tôi không muốn chỉ nhận giải thích lý thuyết, danh sách chức năng hay code minh họa.

**Tôi cần toàn bộ source code thực tế, hoạt động được và có thể chạy để demo đồ án.**

Hãy chủ động:

- Tạo thư mục và file cần thiết.
- Viết đầy đủ source code.
- Cài đặt và cấu hình dependencies khi môi trường cho phép.
- Tạo database.
- Tạo demo data.
- Kết nối toàn bộ chức năng.
- Chạy test.
- Xác định và sửa lỗi.
- Hoàn thiện giao diện.
- Viết hướng dẫn chạy.

Nếu môi trường không cho phép chạy hoặc xác minh một thành phần, cần nêu rõ thành phần đó chưa được kiểm chứng. Không tuyên bố đã chạy thành công nếu chưa chạy.

Khi hoàn thành, báo cáo:

1. Danh sách chức năng đã hoàn thiện.
2. Cấu trúc source code.
3. Hướng dẫn chạy nhanh trên Windows.
4. Tài khoản demo và cách nạp khóa demo.
5. Các test đã chạy và kết quả thực tế.
6. Các chức năng chưa hoàn thiện hoặc còn hạn chế.

**Thứ tự ưu tiên tối cao:**

1. Mã hóa đúng và không làm lộ plaintext/private key.
2. Hoàn thành luồng gửi–nhận–giải mã thật.
3. Phân quyền và kiểm thử bảo mật chính xác.
4. Giao diện hiện đại, đẹp và có animation.
5. Dữ liệu demo đầy đủ.
6. Benchmark và bằng chứng kỹ thuật.
7. Tài liệu và khả năng demo.

Hãy xây dựng hệ thống SecureVault như một sản phẩm Cybersecurity SaaS thực thụ, đồng thời bảo đảm khả năng nghiệm thu các mục tiêu M1–M5 của đồ án.