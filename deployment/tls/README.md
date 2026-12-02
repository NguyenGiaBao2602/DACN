# HTTPS trong lab

Chạy `powershell -ExecutionPolicy Bypass -File deployment/tls/make_tls.ps1` trên trusted provisioning host có OpenSSL (script cũng tìm bản kèm Git for Windows). Script dùng cấu hình riêng để không phụ thuộc OPENSSL_CONF cài bởi phần mềm khác.

Sinh CA ECDSA P-256 (365 ngày), leaf cert ECDSA (90 ngày) với SAN IP, localhost và DNS sender/api/receiver.securevault.test; xác minh từng chain bằng OpenSSL. `-ReuseCA` chỉ phát hành lại leaf cert với CA đã có. Thư mục generated được gitignore. Keep CA private key offline; không copy tới VM2. Mỗi VM chỉ nhận leaf key/cert của mình và public CA certificate. TLS transport key không phải RSA file-decryption key.

Trust public CA có chủ đích trong Current User Root store của máy chạy browser; kiểm tra fingerprint trước:

```powershell
& 'C:\Program Files\Git\usr\bin\openssl.exe' x509 -in deployment/tls/generated/lab-ca.crt -noout -fingerprint -sha256
Import-Certificate -FilePath deployment/tls/generated/lab-ca.crt -CertStoreLocation Cert:\CurrentUser\Root
```

Không tự động thay đổi trust store trong setup. Gỡ certificate bằng thumbprint đúng khi lab kết thúc. Không dùng CA này cho production; không tắt TLS verify.

Client và API đều HTTPS để tránh mixed content. API whitelist chính xác origin client gồm port. Các tên cùng site `.securevault.test` cho phép cookie Secure + SameSite=Lax; sử dụng IP khác nhau trực tiếp là cross-site và cần cấu hình cookie khác. Xem README VM1.
