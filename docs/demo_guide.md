# Kịch bản demo 10–15 phút

Chuẩn bị: `scripts/setup.ps1`, `scripts/start.ps1`. Nếu cần trạng thái mới, dừng mọi phiên rồi chạy `scripts/reset_demo.ps1` (xóa dữ liệu development), sau đó chạy benchmark và CLI scenarios. Dùng browser profile riêng cho Alice/Bob/Mallory khi muốn trình bày song song. Không đổi user trong cùng profile/tab khi profile khác còn phiên cần dùng: logout làm mất hiệu lực các phiên của tài khoản đó.

1. **0–1 phút — Landing:** giới thiệu mã hóa tại client, mở Architecture. Chỉ rõ VM2 không phục vụ JavaScript xử lý private key cho VM3.
2. **1–2 phút — Alice:** đăng nhập `alice@securevault.test`, password `VaultDemo!2026Strong`. Dashboard có 6 file demo mã hóa thật, không có số liệu người dùng quảng cáo giả.
3. **2–4 phút — Khóa:** Alice và Bob lần lượt tạo khóa trong Quản lý khóa, đặt PIN và lưu mã khôi phục. Đảm bảo Bob có khóa công khai đang hoạt động.
4. **4–6 phút — Upload:** chọn tệp TXT/PDF hoặc `Demo_1MB.bin`; nhập username `bob`. Backend tìm tài khoản và khóa công khai hiện hành; giao diện hiển thị người nhận được tra cứu. Trình duyệt mã hóa và tải bản mã lên. Chỉ có tiến độ stage hoàn tất và % upload XHR thực tế; không có % mã hóa giả. Hiển thị size, timing, UUID.
5. **6–7 phút — Storage:** mở `runtime/server/ciphertexts/<uuid>.bin` bằng hex viewer; chỉ có ciphertext. Database chỉ có public keys/wrapped keys; private demo nằm ngoài thư mục server.
6. **7–9 phút — Bob:** profile khác đăng nhập Bob; nhập PIN trong Quản lý khóa. Được chia sẻ với tôi → tệp → Decrypt. (Tùy chọn nhập SHA-256 gốc nhận độc lập.) Tải xuống và giải mã; tệp khôi phục có GCM/manifest SHA-256 xác minh.
7. **9–10 phút — Mallory:** thử GET `/api/files/<uuid>/download` bằng phiên Mallory; 403 và audit denial. Admin cũng không giải mã/tải được nếu không có grant.
8. **10–12 phút — Phòng thử nghiệm bảo mật:** Chạy KB1..KB4; xem status tính từ phép thử, JSON evidence và nguồn. KB2 sửa bản sao, không phá file thật; KB3 database tạm riêng.
9. **12–14 phút — Đánh giá hiệu năng:** xem Python results đã đo; Admin chạy WebCrypto 45 lượt. Chọn môi trường riêng, xem median/min/max, export CSV. Không kết luận performance giữa hai môi trường nếu không kiểm soát máy đo.
10. **14–15 phút — Giới hạn:** metadata vẫn lộ; username lookup tin cậy backend phân phối đúng khóa và không chống được backend bị xâm nhập; không có sender signature; revoke không thu hồi bản sao đã tải; cần khóa cũ để giải mã file cũ.

Các file demo hoàn toàn tổng hợp. Không dùng tài khoản/passphrase development cho triển khai thật.
