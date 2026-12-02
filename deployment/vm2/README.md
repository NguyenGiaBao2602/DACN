# VM2 — Storage & Application Server

Host-only IP `192.168.56.12`, origin `https://api.securevault.test:5000`.

Copy **chỉ** `backend/` (gồm migrations và acl_probe.py), `runtime/server/` nếu chuyển database demo đã tạo, `.env` cấu hình mới và TLS **vm2 ECDSA transport key** + certificate. Không copy `client-data`, tools mã hóa, originals, frontend source/build hoặc khóa RSA giải mã người dùng. Đặt backend dưới root tương tự `C:\SecureVault\backend`; đường dẫn runtime được suy ra ở root này.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
```

Tạo random SECRET_KEY trên VM2, không dùng secret của bản demo. Cấu hình `.env`:

```text
SECRET_KEY=<random value generated on this machine>
VAULT_MODE=lab
VAULT_HOST=192.168.56.12
VAULT_PORT=5000
TLS_CERT=tls/vm2.crt
TLS_KEY=tls/vm2.key
CLIENT_ORIGINS=https://sender.securevault.test:5173,https://receiver.securevault.test:5173
SESSION_SAMESITE=Lax
```

Thêm hosts entries như VM1. Chỉ dùng certificate có SAN `api.securevault.test` và IP .12. TLS key là ECDSA dùng để phục vụ HTTPS, khác hoàn toàn RSA private key giải mã tệp vốn không được đưa lên VM2.

```powershell
.\.venv\Scripts\python.exe -m flask --app backend.run db upgrade
.\.venv\Scripts\python.exe backend/run.py
```

Chỉ mở firewall API 5000 từ mạng host-only. Kiểm tra `/api/health` bằng client có trust CA. Không dùng HTTP ngoài local mode, không dùng CORS `*`, không disable verify TLS.

Không chạy `seed_demo.py` trên VM2 thực nghiệm. Chuẩn bị seed ở trusted host rồi chuyển **chỉ DB và ciphertexts**; hoặc tạo user và đăng ký public key qua UI. Benchmark và KB1/2/4 chạy ở client; KB3 worker server không sinh/nhận khóa file.

Ứng dụng dùng Flask dev HTTPS server để phục vụ đồ án. Production cần WSGI/reverse proxy đã harden, shared rate-limit storage, backup/rotation và đánh giá riêng. Không đặt frontend bundle dưới web root VM2 trong mô hình không tin cậy storage server.
