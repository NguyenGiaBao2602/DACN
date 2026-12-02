# Hướng dẫn sử dụng SecureVault bằng tiếng Việt

Tài liệu dành cho người sử dụng và người trình bày đồ án. Trong ứng dụng, mở **Hướng dẫn sử dụng** ở thanh điều hướng để xem quy trình và câu hỏi thường gặp mà không cần rời trang.

## 1. Khởi động và đăng nhập

Mở PowerShell tại thư mục dự án:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\start.ps1
```

Truy cập **http://127.0.0.1:5173**. Nếu cài trên máy mới, chạy `scripts/setup.ps1` trước. Hệ thống cục bộ dùng hai thành phần: giao diện ở cổng 5173 và API ở cổng 5000. Không đưa dịch vụ HTTP này ra mạng LAN; xem tài liệu triển khai HTTPS khi dùng ba máy ảo.

| Tài khoản mẫu | Email | Mục đích |
|---|---|---|
| Alice | alice@securevault.test | Gửi tệp, quản lý tệp sở hữu, thu hồi và xóa |
| Bob | bob@securevault.test | Nhận tệp và giải mã tại thiết bị |
| Mallory | mallory@securevault.test | Thử truy cập khi không được cấp quyền |
| Quản trị viên demo | admin@securevault.test | Xem nhật ký toàn hệ thống, đo hiệu năng trình duyệt |

**Mật khẩu đăng nhập mẫu:** `VaultDemo!2026Strong`.

Các nút chọn tài khoản ở trang đăng nhập chỉ điền thông tin vào biểu mẫu; vẫn phải bấm **Đăng nhập vào kho tệp**. Tài khoản mẫu chỉ hiển thị trên giao diện phát triển cục bộ và không được dùng cho dữ liệu thật.

Đăng ký tài khoản mới bằng **Đăng ký tài khoản**. Tên đăng nhập gồm 3–40 ký tự thường, chữ số, dấu chấm, gạch dưới hoặc gạch nối. Mật khẩu gồm 12–128 ký tự, có chữ hoa, chữ thường và chữ số. Tài khoản mới chưa có khóa hoặc tệp; trạng thái trống là dữ liệu thực tế.

## 2. PIN và mã khôi phục

| Thông tin | Dùng ở đâu? | Máy chủ có xử lý không? |
|---|---|---|
| Mật khẩu đăng nhập | Đăng nhập và đổi mật khẩu tài khoản | Có, qua kết nối được cấu hình; cơ sở dữ liệu chỉ lưu giá trị băm Argon2id |
| PIN 6 chữ số | Mở khóa bí mật đã mã hóa trên thiết bị | Không; API chỉ lưu các bản mã |
| Mã khôi phục | Đặt PIN mới khi quên PIN | Không; mã chỉ dùng trên thiết bị và không được gửi rõ tới API |

Mã khôi phục được hiển thị một lần khi tạo khóa hoặc đổi PIN. Hãy lưu riêng và an toàn. Đổi PIN sẽ tạo mã mới, làm mã trước đó hết hiệu lực. Nếu mất cả PIN và mã khôi phục thì không thể phục hồi khóa bí mật.

## 3. Tạo và mở khóa

1. Mở **Quản lý khóa** → **Tạo cặp khóa RSA**.
2. Nhập và xác nhận PIN 6 chữ số.
3. Khóa RSA-3072 được sinh trên trình duyệt; khóa bí mật được mã hóa bằng PIN và mã khôi phục trước khi lưu vào kho tài khoản.
4. Lưu mã khôi phục khi hộp thoại hiển thị. Không có khóa bí mật rõ hoặc PIN nào được gửi lên máy chủ.
5. Khi khóa đang khóa, nhập PIN trong **Quản lý khóa** để mở khóa trên thiết bị.

### Đổi hoặc khôi phục PIN

1. **Đổi PIN:** chọn **Đổi PIN**, nhập PIN hiện tại và PIN mới. Khóa bí mật không đổi; mã khôi phục mới được hiển thị và mã cũ hết hiệu lực.
2. **Quên PIN:** chọn **Quên PIN?**, nhập mã khôi phục và PIN mới. Khóa bí mật và khả năng giải mã các tệp cũ được giữ nguyên.
3. Với kho khóa cũ chưa có mã khôi phục, hãy đổi PIN khi còn nhớ PIN hiện tại để thiết lập mã trước khi cần khôi phục.

**Khóa lại** hoặc đăng xuất khi dùng xong. Tham chiếu đến khóa được bỏ sau 15 phút không tương tác; trình duyệt không bảo đảm xóa an toàn mọi bản sao trong bộ nhớ.

## 4. Alice gửi tệp cho Bob

1. Bob mở khóa đúng khóa bí mật trong **Quản lý khóa**, chọn **Hiển thị QR** và đưa mã cho Alice qua kênh độc lập (ví dụ hiển thị trực tiếp trên thiết bị của Bob). Trong thực nghiệm cục bộ, có thể dùng `client-data/bob/fingerprint.txt` để mô phỏng dấu vân tay nhận độc lập.
2. Alice đăng nhập. Nếu muốn tự giải mã lại tệp mình gửi, Alice cần mở khóa bí mật khớp với khóa công khai hiện hành của mình trước khi tải lên.
3. Mở **Mã hóa và tải lên**, kéo/thả hoặc bấm **Chọn tệp từ thiết bị**. Giới hạn mỗi tệp là **50 MiB = 52.428.800 byte**.
4. Chọn Bob trong ô **Người nhận**. Chỉ người có khóa công khai đang hoạt động mới xuất hiện trong danh sách này.
5. Quét QR bằng camera hoặc chọn ảnh QR do Bob cung cấp; có thể nhập dấu vân tay thủ công làm phương án dự phòng. Xác nhận đã nhận mã qua kênh độc lập rồi bấm **Xác minh dấu vân tay khóa**. Không sao chép giá trị từ cùng trang chọn người nhận.
6. Bấm **Mã hóa và tải lên**. Trình duyệt tính giá trị băm, sinh khóa AES mới, mã hóa nội dung, bọc khóa AES bằng RSA-OAEP rồi mới truyền bản mã.
7. Chờ trạng thái **Đã mã hóa và lưu trữ thành công**. Kết quả hiển thị kích thước, thời gian xử lý, người nhận, thuật toán và mã định danh tệp.

Thanh giai đoạn phản ánh công việc đã hoàn tất. AES và RSA là thao tác một lần, không có phần trăm mã hóa giả. Phần trăm truyền phản ánh số byte của yêu cầu đã gửi; 100% byte gửi chưa đồng nghĩa máy chủ đã xác nhận lưu.

Nếu hủy khi đang truyền, kiểm tra **Tệp của tôi**: máy chủ có thể đã lưu trước khi nhận tín hiệu hủy. Hệ thống không tự coi yêu cầu hủy là bằng chứng tệp chưa được lưu.

## 5. Bob tải và giải mã

1. Bob cần tạo cặp khóa và PIN trong **Quản lý khóa** trước; sau đó nhập PIN để mở khóa bí mật.
2. Vào **Được chia sẻ với tôi**, tìm tệp và mở **Chi tiết tệp** → thẻ **Giải mã**.
3. Có thể nhập **SHA-256 gốc từ kênh tin cậy** nếu người gửi cung cấp. Giá trị này phải có đúng 64 ký tự hệ thập lục phân.
4. Bấm **Tải xuống và giải mã tại máy**. Máy chủ kiểm tra quyền trước khi trả gói bản mã; trình duyệt mở bọc AES, xác thực GCM và đối chiếu giá trị băm.
5. Chỉ khi mọi kiểm tra thành công mới có tệp đầu ra để lưu. Sai khóa, bản mã bị sửa hoặc giá trị băm không khớp đều bị từ chối; không xuất một phần nội dung gốc.

Nút **Tải gói bản mã** lưu tệp `.svault`, vẫn ở dạng mã hóa. Nó không tương đương với tải bản rõ. Các PEM trong `client-data/` là fixture cho công cụ kiểm thử/CLI cũ, không được giao diện hiện tại tự nạp.

## 6. Chia sẻ lại, thu hồi và xóa

- **Chia sẻ lại:** mở đúng khóa, vào thẻ **Chia sẻ**, chọn người nhận mới, xác minh dấu vân tay rồi bấm **Bọc lại khóa và chia sẻ**. Máy khách bọc lại cùng khóa AES cho người nhận mới; không gửi khóa AES dạng rõ lên API.
- **Thu hồi:** chủ sở hữu vào danh sách người nhận trong Chi tiết tệp rồi bấm **Thu hồi quyền tải tiếp**. Yêu cầu tải tiếp theo từ người bị thu hồi nhận HTTP 403.
- **Xóa:** chỉ chủ sở hữu được xóa. Đọc thông báo và xác nhận **Xác nhận xóa bản trên máy chủ** để xóa bản mã lưu tại máy chủ.

Thu hồi hoặc xóa trên máy chủ không xóa được bản rõ, bản mã hoặc khóa người nhận đã tải. Người còn quyền truy cập có thể chia sẻ lại. Quyền sở hữu không thay thế khóa giải mã, kể cả với quản trị viên.

## 7. Tìm kiếm, nhật ký và dữ liệu thống kê

Ô tìm kiếm trên thanh đầu trang tìm trong cả tệp sở hữu và tệp được chia sẻ với tài khoản. Các danh sách vẫn kiểm tra quyền tại API. Trong từng trang tệp, dùng bộ lọc loại, sắp xếp, phân trang hoặc đổi giữa danh sách và thẻ.

**Nhật ký kiểm toán** cho phép lọc theo ngày, người thực hiện, thao tác và kết quả; xuất CSV hoặc JSON. Giao diện hiển thị tên thao tác tiếng Việt; các mã kỹ thuật gốc trong dữ liệu xuất và bằng chứng vẫn được giữ để kiểm tra lại.

User thông thường chỉ xem nhật ký của mình; quản trị viên xem toàn hệ thống. Sự kiện giải mã và các kết quả từ trình duyệt được ghi rõ **máy khách tự báo cáo**. Số liệu này không phải chứng thực từ xa.

## 8. Kiểm chứng bảo mật và hiệu năng

Trong **Phòng thử nghiệm bảo mật**, chọn KB1–KB4, đọc phần trước kiểm soát / cơ chế bảo vệ / kết quả mong đợi rồi bấm **Chạy thử nghiệm**. Giao diện chỉ hiển thị **Đạt** hoặc **Không đạt** sau khi có kết quả thực tế. Tải bằng chứng JSON để đối chiếu. **Làm mới thử nghiệm** xóa trạng thái hiển thị, không xóa lịch sử và không đặt lại toàn bộ database.

Trong **Đánh giá hiệu năng**, chọn môi trường Python hoặc Web Crypto và loại dữ liệu. Quản trị viên có thể đo trên trình duyệt: 3 kích thước × 3 loại dữ liệu × 5 lần = 45 lượt. Mỗi bộ lọc chỉ hiển thị các dòng thuộc nhóm đã chọn; ví dụ một loại dữ liệu có 15 lượt trong một đợt đo 45 lượt. Không cộng hoặc gộp hai môi trường để kết luận tốc độ.

Số thập phân dùng dấu phẩy theo quy ước tiếng Việt. Ngày giờ dùng múi giờ Việt Nam (UTC+7). Các đơn vị MiB, MiB/s và tên AES-GCM, RSA-OAEP, SHA-256 được giữ nguyên để chính xác về kỹ thuật.

## 9. Xử lý lỗi thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| Không có người nhận cần tìm | Người nhận cần tạo và đăng ký khóa công khai đang hoạt động |
| Nút tải lên chưa bật | Chọn tệp, chọn người nhận và hoàn tất đối chiếu dấu vân tay qua kênh độc lập |
| Không mở được khóa | Kiểm tra đúng tệp khóa PKCS#8, mật khẩu bảo vệ khóa và phiên bản; không dùng mật khẩu đăng nhập thay cho mật khẩu khóa |
| Đã mở khóa nhưng không giải mã được tệp cũ | Dùng khóa bí mật cũ gắn với dấu vân tay của khóa đã bọc cho tệp đó |
| GCM hoặc SHA-256 báo lỗi | Không dùng tệp lỗi làm dữ liệu hợp lệ; kiểm tra lại nguồn gói, khóa và giá trị băm đối chiếu |
| HTTP 401 | Đăng nhập lại; phiên có thể hết hạn hoặc bị vô hiệu hóa khi tài khoản đăng xuất/đổi mật khẩu ở nơi khác |
| HTTP 403 | Kiểm tra quyền tệp, trạng thái thu hồi, mã chống CSRF và nguồn gửi yêu cầu; không bỏ qua kiểm tra quyền |
| Web Crypto không hoạt động | Dùng localhost/127.0.0.1 trong local hoặc HTTPS được tin cậy trên các máy ảo |
| Không thấy số liệu đo | Chọn đúng môi trường/loại dữ liệu hoặc chạy phép đo trước; hệ thống không điền số liệu giả |

Xem thêm [mô hình đe dọa](threat_model.md), [hướng dẫn demo 10–15 phút](demo_guide.md) và [kết quả xác minh](verification.md).
