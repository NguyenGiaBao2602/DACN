# Chạy hai client trên hai máy Windows trong cùng LAN

Mô hình này dùng máy A làm API và máy phục vụ giao diện HTTPS; máy B chỉ cần trình duyệt. Cả hai máy mở cùng một địa chỉ giao diện nhưng đăng nhập bằng hai tài khoản riêng. Không chuyển tiếp cổng trên router và không dùng cấu hình này cho Internet/production.

## 1. Chuẩn bị máy A

Hai máy phải ở cùng Wi-Fi/LAN. Trên máy A, lấy IPv4 của card mạng đang dùng bằng `ipconfig`. IP hiện tại của máy A trong môi trường phát triển là `192.168.1.9`; nếu IP khác, thay giá trị đó trong toàn bộ hướng dẫn.

Chạy setup nếu chưa cài:

```powershell
.\scripts\setup.ps1
```

Tạo CA lab nếu chưa có `deployment/tls/generated/lab-ca.crt` và `lab-ca.key`:

```powershell
.\deployment\tls\make_tls.ps1
```

Tạo chứng chỉ HTTPS riêng có SAN khớp IP máy A:

```powershell
.\deployment\tls\make_lan_tls.ps1 -LanIP 192.168.1.9
```

Chứng chỉ và khóa riêng sẽ được tạo trong `deployment/tls/generated/`. Không gửi `lab-ca.key` hoặc `lan-192-168-1-40.key` sang máy B.

## 2. Tin cậy CA lab trên cả hai máy

Chỉ chuyển tệp công khai `deployment/tls/generated/lab-ca.crt` sang máy B. Trên máy A và B, kiểm tra SHA-256 với nhau qua một kênh riêng:

```powershell
certutil -hashfile .\lab-ca.crt SHA256
```

Sau khi xác nhận fingerprint, nhập CA vào kho chứng chỉ người dùng hiện tại trên mỗi máy:

```powershell
Import-Certificate -FilePath .\lab-ca.crt -CertStoreLocation Cert:\CurrentUser\Root
```

Không bỏ qua cảnh báo TLS trong trình duyệt.

## 3. Cấu hình `.env` trên máy A

Giữ `SECRET_KEY` ngẫu nhiên do `setup.ps1` tạo và đặt các giá trị sau (thay IP nếu cần):

```dotenv
VAULT_MODE=lab
VAULT_HOST=192.168.1.9
VAULT_PORT=5000
TLS_CERT=deployment/tls/generated/lan-192-168-1-9.crt
TLS_KEY=deployment/tls/generated/lan-192-168-1-9.key
CLIENT_ORIGINS=https://192.168.1.9:5173
SESSION_SAMESITE=Lax
```

Nếu một phiên local đang chạy, dừng nó trước:

```powershell
.\scripts\stop.ps1
```

Cho phép TCP 5000 (API) và 5173 (giao diện) chỉ trên mạng Private. Chạy PowerShell với quyền Administrator:

```powershell
New-NetFirewallRule -DisplayName 'SecureVault LAN API' -Direction Inbound -Action Allow -Protocol TCP -LocalPort 5000 -Profile Private -RemoteAddress LocalSubnet
New-NetFirewallRule -DisplayName 'SecureVault LAN Client' -Direction Inbound -Action Allow -Protocol TCP -LocalPort 5173 -Profile Private -RemoteAddress LocalSubnet
```

Khởi động chế độ LAN:

```powershell
.\scripts\start-lan.ps1 -HostAddress 192.168.1.9
```

Script build giao diện với API HTTPS, hiện các nút điền nhanh tài khoản demo trên trang đăng nhập, chạy API và phục vụ giao diện trên IP LAN đã chỉ định. Các nút chỉ điền email/mật khẩu của Alice, Bob, Mallory hoặc Admin; tài khoản demo cần được tạo sẵn. Nếu IP của máy A thay đổi, cập nhật `.env`, tạo lại chứng chỉ cho IP mới và chạy lại script.

## 4. Kết nối máy B

Trên máy B, mở trình duyệt tới:

```text
https://192.168.1.9:5173
```

Máy B không cần chạy backend hoặc `start.ps1`. Trên máy A và B, dùng hai phiên trình duyệt độc lập để đăng nhập hai tài khoản khác nhau. Mỗi tài khoản tạo khóa và PIN riêng; người gửi nhập username người nhận. Backend tra cứu tài khoản và khóa công khai đang hoạt động; luồng này tin cậy máy chủ phân phối đúng khóa, không có bước đối chiếu fingerprint qua kênh riêng.

Nếu không kết nối được, kiểm tra hai máy cùng LAN, IP máy A, firewall Private profile, CA trust và nhật ký `runtime/logs/lan-*.err.log`. Không chuyển `VAULT_MODE` về `local`, không bind dịch vụ ra Internet và không tạo port-forward trên router.
