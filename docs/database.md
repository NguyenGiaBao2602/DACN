# Cơ sở dữ liệu

SQLite trên đĩa: `runtime/server/vault.db`. SQLAlchemy bật foreign keys và busy timeout. Mỗi bảng có primary key, quan hệ có foreign key; người dùng có email/username unique; key version unique theo user; grant unique theo file/user/key. Kích thước gốc có CHECK 0–50 MiB. Index cho owner, recipient, timestamp và action.

```mermaid
erDiagram
 users ||--o{ public_keys : registers
 users ||--o{ encrypted_files : owns
 users ||--o{ file_recipients : receives
 public_keys ||--o{ file_recipients : wraps
 encrypted_files ||--o{ file_recipients : grants
 users ||--o{ audit_logs : acts
 users ||--o{ security_test_runs : executes
 users { int id PK string username UK string email UK string password_hash string role int session_version }
 public_keys { int id PK int user_id FK int key_version string public_key_pem string fingerprint_sha256 string status }
 encrypted_files { string id PK int owner_id FK string storage_path int original_size int encrypted_size string nonce string authentication_tag string aad string ciphertext_sha256 string status }
 file_recipients { int id PK string file_id FK int recipient_id FK int public_key_id FK string wrapped_aes_key datetime revoked_at }
 audit_logs { int id PK int actor_id FK string action string resource_id string result datetime event_time json details_json }
 benchmark_runs { int id PK int file_size string file_type float encryption_time_ms float decryption_time_ms float wrapping_time_ms float unwrapping_time_ms json environment_info }
 security_test_runs { int id PK int actor_id FK string scenario_code string status json evidence }
```

Không có cột AES key rõ, private key hoặc hash plaintext. Hash ciphertext phục vụ kiểm tra bản lưu; hash gốc nằm trong manifest đã mã hóa. Tên/MIME/kích thước được xem là metadata công khai với server.

Migration gốc: `backend/migrations/versions/a45265501abe_initial_vault_schema.py`. Chạy từ root:

```powershell
.\.venv\Scripts\python.exe -m flask --app backend.run db upgrade
```

Seed sử dụng cùng API với client cho đăng ký public key và upload; không chèn các số liệu dashboard giả. Xóa file chuyển metadata sang `deleted`, xóa ciphertext; audit được giữ. Thu hồi đánh dấu `revoked_at`; không xóa lịch sử key/grant. Các phiên đăng nhập dùng cookie đã ký, đối chiếu session_version trong DB. Logout và đổi password vô hiệu hóa các phiên khác của tài khoản.
