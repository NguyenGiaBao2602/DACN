"""Nhãn tài liệu tiếng Việt; giữ nguyên tên trường, endpoint và mã giao thức."""
SUMMARIES={
 'health':'Kiểm tra trạng thái API','csrf':'Khởi tạo mã chống CSRF','register':'Đăng ký tài khoản','signin':'Đăng nhập','me':'Xem tài khoản hiện tại','signout':'Đăng xuất và vô hiệu hóa phiên','password_change':'Đổi mật khẩu đăng nhập','profile':'Cập nhật thông tin cá nhân','users':'Liệt kê thông tin tài khoản đang hoạt động','user_recipient':'Tra cứu người nhận và khóa công khai theo username','register_key':'Đăng ký hoặc xoay khóa công khai','my_keys':'Xem lịch sử khóa công khai của tài khoản','user_keys':'Xem khóa công khai của người dùng','key_fingerprint':'Xem dấu vân tay khóa công khai','upload':'Tải bản mã và khóa phiên đã bọc lên','files':'Liệt kê tệp thuộc phạm vi truy cập','detail':'Xem siêu dữ liệu tệp','download':'Tải gói bản mã dành cho người dùng hiện tại','delete':'Xóa bản mã do tài khoản sở hữu','share':'Chia sẻ bằng khóa phiên đã bọc lại tại máy khách','revoke':'Thu hồi quyền tải tiếp của người nhận','file_activity':'Xem hoạt động liên quan đến tệp','file_event':'Lưu sự kiện giải mã do máy khách báo cáo','logs':'Tra cứu hoặc xuất nhật ký kiểm toán','dashboard':'Tổng hợp số liệu từ cơ sở dữ liệu','scenario_record':'Chạy kiểm tra quyền hoặc lưu bằng chứng thử nghiệm','scenario_results':'Xem lịch sử kết quả thử nghiệm','benchmarks':'Liệt kê kết quả đo hiệu năng','benchmark_detail':'Xem chi tiết lượt đo','benchmark_record':'Lưu đợt đo Web Crypto do quản trị viên gửi lên','benchmark_export':'Xuất kết quả đo hiệu năng thành CSV',
}
DESCRIPTIONS={
 'Successful JSON response':'Trả kết quả JSON thành công.','Invalid request':'Dữ liệu yêu cầu không hợp lệ.','Authentication required':'Cần đăng nhập để tiếp tục.','Permission, CSRF or origin denied':'Bị từ chối do quyền truy cập, mã chống CSRF hoặc nguồn yêu cầu không hợp lệ.','Not found':'Không tìm thấy tài nguyên.','Rate limited':'Vượt giới hạn tần suất yêu cầu.',
 'Obtain from GET /api/auth/csrf; replaced on login.':'Lấy từ GET /api/auth/csrf; dùng mã mới do API trả về sau đăng nhập.',
 'RSA3072 SPKI only. Never send a private key.':'Chỉ nhận khóa công khai RSA-3072 SPKI; không gửi khóa bí mật.',
 'Admin: measured client-reported WebCrypto results only.':'Chỉ quản trị viên: nhận kết quả Web Crypto đã đo tại máy khách, có nguồn tự báo cáo.',
 'JSON UploadMetadata; no plaintext hash or private keys.':'Chuỗi JSON theo UploadMetadata; không có giá trị băm bản rõ hoặc khóa bí mật.',
 'Ciphertext without trailing GCM tag. Original file limit 50 MiB.':'Bản mã không kèm thẻ GCM ở cuối; tệp gốc tối đa 50 MiB.',
 'Ciphertext stored; file metadata returned':'Đã lưu bản mã; trả về siêu dữ liệu tệp.',
 'Original file exceeds 50 MiB or request body exceeds 51 MiB':'Tệp gốc vượt 50 MiB hoặc tổng nội dung yêu cầu vượt 51 MiB.',
 'Encrypted package with current user wrapped keys only':'Gói bản mã chỉ kèm khóa phiên đã bọc dành cho người dùng hiện tại.',
 'RSA OAEP 384 bytes':'Khóa đã bọc RSA-OAEP dài 384 byte.','12 bytes':'Nonce 12 byte (96 bit).','16 bytes, separate from ciphertext':'Thẻ xác thực 16 byte, tách riêng khỏi bản mã.',
 'Canonical UTF8 JSON in exact field order; see architecture.md':'JSON UTF-8 chuẩn hóa với thứ tự trường cố định; xem architecture.md.',
 'Ciphertext-only storage. Public metadata visible. Trusted client crypto, explicit ACL and CSRF.':'Chỉ lưu nội dung tệp dạng bản mã; siêu dữ liệu vẫn hiển thị. Mật mã thực hiện ở máy khách tin cậy; máy chủ kiểm tra quyền và mã chống CSRF.',
 'Loopback development only':'Chỉ phát triển qua địa chỉ loopback.','Three-VM lab':'Thực nghiệm ba máy ảo.',
}
def localize_contract(value):
    if isinstance(value,list):return [localize_contract(item) for item in value]
    if not isinstance(value,dict):return value
    result={}
    for key,item in value.items():
        if key=='description' and isinstance(item,str):result[key]=DESCRIPTIONS.get(item,item)
        elif key=='summary' and isinstance(item,str):result[key]=SUMMARIES.get(item.replace(' ','_'),item)
        else:result[key]=localize_contract(item)
    return result
