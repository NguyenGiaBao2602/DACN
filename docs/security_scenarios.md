# Bốn kịch bản thực nghiệm

Chạy `python tools/security_test_runner.py` trên client đáng tin cậy; kết quả JSON lưu `artifacts/security/scenarios.json` và bản ghi được lưu vào database local để UI hiển thị. Không sửa tệp của người dùng. UI **Phòng thử nghiệm bảo mật** chạy bằng Web Crypto trên fixture mới cho KB1/2/4; KB3 gọi worker subprocess độc lập, database SQLite tạm và session khác. Process tách biệt tránh thay đổi cấu hình rate limiter của API thật.

| Kịch bản | Baseline / hành động | Kỳ vọng và bằng chứng thực tế |
|---|---|---|
| KB1 | Tạo plaintext tổng hợp tại client; ghi ciphertext ra storage fixture riêng | Ciphertext khác dữ liệu gốc; SHA-256 trước/sau khớp; byte preview và hash |
| KB2 | Lật bit byte 0 ciphertext, rồi byte 0 tag trong hai bản sao | Cả hai bị từ chối; `InvalidTag` (Python) / GCM authentication failure (Web Crypto); không tạo tệp output |
| KB3 | Session Mallory yêu cầu file của Alice trong isolated DB | HTTP 403, response không có ciphertext, audit `file.access_denied` ghi đúng actor |
| KB4 | RSA private key không liên quan unwrap wrapped key | `ValueError`/`OperationError`; fingerprint hai khóa khác nhau; không có AES/plaintext output |

Nút **Làm mới thử nghiệm** trên UI chỉ xóa trạng thái hiển thị và thông báo lần chạy tiếp theo dùng fixture mới; lịch sử audit/evidence vẫn giữ. Dùng `scripts/reset_demo.ps1` nếu chủ đích là tái tạo toàn bộ dữ liệu demo. Reset demo có tính phá hủy đối với dữ liệu development đã tạo.

Giao diện không mặc định Pass. Status được tính từ phép thử. Các report do client gửi lên được gắn `client-reported-WebCrypto`; chúng không phải phép đo được máy chủ chứng thực. Đối chiếu với pytest và CLI riêng khi viết báo cáo đồ án.
