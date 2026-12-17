# Kiến trúc và ranh giới tin cậy

VM1 và VM3 chạy cùng client độc lập từ bản build đã kiểm tra. VM2 chỉ cung cấp API, không cung cấp JavaScript cho client. Local: Vite :5173 chuyển tiếp /api tới Flask :5000. Mạng lab: client độc lập phục vụ HTTPS và gọi API qua CORS whitelist, credentials + CSRF.

```mermaid
flowchart LR
 A[VM1 Sender .11\nTrusted React + Web Crypto] -->|HTTPS: username lookup| S[VM2 .12\nFlask API + SQLite + ciphertext]
 S -->|Active public key for account| A
 A -->|HTTPS: ciphertext + wrapped keys| S
 S -->|HTTPS: ciphertext + recipient wrapped key| B[VM3 Receiver .13\nTrusted client + encrypted PKCS8]
 B -->|SPKI public key only| S
```

## Package v1

Gói upload v1 gồm `package_version=1`, `file_id` UUID v4, `original_filename`, `mime_type`, `original_size`, `encrypted_size`, `algorithm`, `nonce` base64 12 byte, `authentication_tag` base64 16 byte, `aad`, `ciphertext` base64 (không kèm tag), cùng các grant đầy đủ để máy chủ kiểm tra ACL. `.svault` tải về chỉ chứa `wrapped_key` trong mỗi grant; bỏ `user_id`, `public_key_id`, `fingerprint`, `created_at` và `encrypted_size`. Client thử các wrapped key với khóa bí mật đang mở để hỗ trợ các phiên bản khóa cũ.

AAD là UTF-8 JSON compact với thứ tự trường cố định: `{file_id,package_version,original_filename,mime_type,original_size}`. Payload trước AES gồm uint32 big endian độ dài manifest, UTF-8 JSON manifest `{sha256}`, rồi nội dung gốc. SHA-256 gốc chỉ nằm trong ciphertext. GCM xác thực toàn bộ trước khi tạo Blob đầu ra. Manifest là kiểm tra tính nhất quán, không phải chữ ký xác thực người gửi; cần hash/chữ ký qua kênh độc lập để xác minh nguồn gốc.

Mỗi file sinh AES-256 và nonce 96 bit mới. Web Crypto trả ciphertext||tag, client tách 16 byte cuối; Python nối lại khi decrypt. RSA-3072 OAEP SHA-256, MGF1 SHA-256, label null. Public SPKI PEM, fingerprint SHA-256 trên SPKI DER lowercase hex. Private PKCS8 PBES2/PBKDF2-HMAC-SHA256 (600000 iterations, salt 16 byte) + AES-256-CBC, passphrase >=12 ký tự; file PEM tương thích Python cryptography. Bản private rõ chỉ trong bộ nhớ phiên; logout/lock xóa tham chiếu. File private mã hóa chỉ lưu phía client.

Metadata tên, loại, kích thước, thời gian, chủ sở hữu và người nhận được công khai cho server và có thể lộ đặc điểm nội dung. Trong package v1, tên, loại, kích thước gốc và file ID vẫn hiển thị trong AAD; bỏ các bản sao trường JSON không che được giá trị khỏi người đọc package. Muốn che chúng cần định dạng phiên bản mới đưa metadata vào manifest mã hóa. Server kiểm tra schema và AAD nhưng không thể chứng minh ciphertext hợp lệ hay không có client gửi nhầm plaintext; trusted client là một giả định. Không lưu hash plaintext công khai. Admin chỉ xem log và thống kê, không vượt ACL tải file.

Khi chọn người nhận bằng username, backend tra cứu tài khoản và khóa công khai đang hoạt động rồi kiểm tra lại quan hệ giữa tài khoản, khóa và grant lúc upload/share. Đây là xác minh nhất quán trong cùng backend, không phải xác minh danh tính hoặc fingerprint độc lập. Người dùng tin cậy backend phân phối đúng public key; backend bị xâm nhập có thể trả về khóa của kẻ tấn công. Thu hồi chặn yêu cầu tải tiếp theo; không thu hồi bản mã/khóa đã tải. Key rotation giữ lịch sử public keys, grants gắn key ID cũ. Người dùng cần giữ private key cũ mã hóa để đọc dữ liệu cũ.
