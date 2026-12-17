# API

Contract máy đọc được: [openapi.json](openapi.json). Prefix `/api`, JSON UTF-8. Cookie session có HttpOnly, SameSite=Lax; Secure ngoài local mode. Lấy CSRF token bằng GET `/api/auth/csrf`; gửi header `X-CSRF-Token` cho mọi POST/PUT/DELETE, kể cả login/register. Sau login dùng token mới trả trong response.

| Nhóm | Endpoint và chức năng |
|---|---|
| Auth | GET auth/csrf, POST auth/register, POST auth/login, POST auth/logout, GET auth/me, PUT auth/password, PUT auth/profile |
| Directory | GET users: thông tin tài khoản đang hoạt động; GET users/{username}/recipient: tra cứu một username cùng khóa công khai hiện hành |
| Keys | POST keys/public hoặc keys/rotate (chỉ public_key_pem), GET keys/me, GET keys/users/{id}, GET keys/fingerprint/{key_id} |
| Files | POST files/upload (multipart ciphertext + metadata), GET files?scope=mine/received/sent/all&q=, GET files/{id}, GET files/{id}/download, DELETE files/{id} |
| Sharing | POST files/{id}/share (`wrapped_keys`), POST files/{id}/revoke (`recipient_id`) |
| Activity | GET files/{id}/activity, POST files/{id}/events (`decrypt.success`, `decrypt.failure`, `integrity.failure`, đều client-reported) |
| Dashboard | GET dashboard/overview; activity/storage/charts là aliases cùng snapshot lấy DB |
| Audit | GET security/audit-logs hoặc security/events; filters action/result/date/actor_id; format=csv/json |
| Lab | POST security/scenarios/{KB1..KB4}/run; GET .../results |
| Benchmark | GET benchmarks, GET benchmarks/{id}, POST benchmarks/run (Admin nhập batch WebCrypto đã đo ở client), GET benchmarks/export |
| Health | GET health |

API file list trả toàn bộ danh sách trong quota; search server có hỗ trợ. UI thực hiện sort/filter/page 8 dòng cho file và 12 dòng cho audit. Audit query giới hạn 2000 bản ghi mới nhất. Đây là lựa chọn demo local; pagination cursor ở API cần bổ sung cho quy mô production.

Luồng chọn người nhận tra cứu username đã đăng nhập ở backend và chỉ trả khóa công khai đang hoạt động của tài khoản đó. API kiểm tra lại ràng buộc user/key/status khi upload hoặc share. Luồng này không xác minh khóa qua kênh độc lập; người dùng tin cậy máy chủ phân phối đúng khóa. Vì vậy nó không chống được máy chủ bị xâm nhập hoặc bị kiểm soát thay khóa.

Upload chỉ nhận metadata allowlist và ciphertext thô; tag lưu riêng. Metadata không chứa hash plaintext hoặc private key. Khi download, mỗi người chỉ nhận wrapped keys của chính họ, không kèm `user_id`, `public_key_id` hoặc `fingerprint`; `created_at` và `encrypted_size` cũng được lược bỏ khỏi gói tải. Các trường `file_id`, tên tệp, MIME và kích thước gốc vẫn có trong package v1 vì chúng được ràng buộc trong AAD và cần cho kiểm tra/khôi phục. Owner không tự có quyền giải mã nếu không có grant/khóa phù hợp. Admin không bypass ACL file. Owner được xóa/revoke; user đang có quyền được share bằng wrapped key mới được tạo tại client.

401: chưa xác thực / phiên không còn hợp lệ. 403: không có quyền/CSRF/origin sai. 404: UUID hợp lệ nhưng không có tài nguyên. 400: dữ liệu sai. 409: trùng ID/key/user. 413: vượt request body limit. 429: rate limit. Không trả stack trace.

`POST benchmarks/run` không chạy mật mã trên VM2: nó nhận batch đo từ trusted browser Admin, gắn nguồn client-reported. Python CLI import database local riêng, không mở endpoint chạy shell tùy ý.
