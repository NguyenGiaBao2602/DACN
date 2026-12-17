# VM3 — Receiver / Key Custody

Host-only IP `192.168.56.13`, trusted origin `https://receiver.securevault.test:5173`.

Lặp lại setup independent client theo [VM1](../vm1/README.md), dùng riêng `vm3.crt` / `vm3.key`, cùng `VITE_API_URL=https://api.securevault.test:5000`. Trust public CA và hosts entries trên browser machine.

```powershell
python tools/serve_client.py --host 192.168.56.13 --port 5173 --cert tls/vm3.crt --key tls/vm3.key --api-origin https://api.securevault.test:5000
```

Bob đăng ký tài khoản, Generate RSA key trong browser; chỉ public key tới VM2. Lưu encrypted private PKCS8 trên filesystem VM3 với passphrase riêng. Alice chọn Bob bằng username; backend phân phối khóa đang hoạt động đã gắn với tài khoản. Cách này tin cậy backend và không chống được backend bị xâm nhập; muốn xác minh độc lập thì cần trao fingerprint qua kênh riêng. Nếu dùng seed, chỉ copy `client-data/bob/` tới VM3 từ trusted development host; không đặt dưới thư mục static frontend/dist được phục vụ HTTP.

Được chia sẻ với tôi → chọn tệp → Decrypt. Import đúng private key/phiên bản, xác minh GCM và encrypted-manifest hash; có thể thêm trusted original SHA-256 qua kênh riêng. Không xuất plaintext nếu xác thực lỗi. Khi xoay khóa, giữ encrypted private keys cũ; key mới không mở được gói đã bọc bằng key cũ.

Kiểm tra CA với OpenSSL `verify -CAfile lab-ca.crt vm3.crt`; kiểm tra hostname với `openssl x509 -in vm3.crt -noout -ext subjectAltName`. Không bỏ qua cảnh báo trình duyệt. Không có dịch vụ cloud bắt buộc.
