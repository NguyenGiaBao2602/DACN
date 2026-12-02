# VM1 — Sender

Host-only IP `192.168.56.11`; trusted client origin `https://sender.securevault.test:5173`.

Trên mỗi VM thêm vào hosts (Windows: `C:\Windows\System32\drivers\etc\hosts`, quyền Administrator):

```text
192.168.56.11 sender.securevault.test
192.168.56.12 api.securevault.test
192.168.56.13 receiver.securevault.test
```

Các hostname có cùng site `securevault.test`, giúp cookie SameSite=Lax dùng được giữa client/API. IP vẫn đúng topology. Không dùng raw IP với cookie Lax cho cross-site fetch; nếu buộc dùng IP, cần `SESSION_SAMESITE=None` ở API, HTTPS và trình duyệt cho phép third-party cookie trong lab. Nên dùng hostname như trên.

1. Copy client source đã review + package lock, `tools/serve_client.py`, Python 3.11+, TLS vm1.crt/vm1.key và public `lab-ca.crt`. Không copy CA private key tới VM2.
2. Trust public lab CA trong **Current User** store sau khi đối chiếu fingerprint CA. Ví dụ PowerShell: `Import-Certificate -FilePath .\tls\lab-ca.crt -CertStoreLocation Cert:\CurrentUser\Root`. Đây là CA lab; gỡ bằng thumbprint khi kết thúc lab. Không tắt kiểm tra TLS hoặc bỏ qua cảnh báo chứng chỉ.
3. Từ thư mục frontend, tạo `.env.local`:

```text
VITE_API_URL=https://api.securevault.test:5000
```

4. `npm ci`, `npm run build`. Kiểm tra SHA-256 của bundle khi phân phối; nhận source/build qua kênh độc lập VM2.
5. Từ root client checkout:

```powershell
python tools/serve_client.py --host 192.168.56.11 --port 5173 --cert tls/vm1.crt --key tls/vm1.key --api-origin https://api.securevault.test:5000
```

Mở origin sender. Tạo user Alice và key trên client hoặc chuyển fixture Alice từ host tin cậy. Private key Alice mã hóa chỉ ở VM1. Fingerprint Bob nhận qua kênh ngoài API. Chỉ server VM2 phải mở cổng API 5000 trong lab firewall; không công khai ra Internet.
