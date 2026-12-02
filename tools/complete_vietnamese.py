from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]

for file in (ROOT/'frontend'/'tests').glob('*.mjs'):
    text=file.read_text(encoding='utf-8')
    for before,after in {
      'Welcome back,':'Chào mừng trở lại,','Secure your files':'Bảo vệ tệp tin',
      'Details for Confidential_Report.txt':'Chi tiết tệp Confidential_Report.txt',
    }.items():text=text.replace(before,after)
    file.write_text(text,encoding='utf-8')

backend={
 'JSON object required.':'Dữ liệu gửi lên phải là một đối tượng JSON hợp lệ.',
 'Tên, username hoặc email không hợp lệ.':'Họ tên, tên đăng nhập hoặc địa chỉ email không hợp lệ.',
 'Username hoặc email đã được sử dụng.':'Tên đăng nhập hoặc địa chỉ email đã được sử dụng.',
 'Chỉ gửi public_key_pem; private key không được gửi tới API.':'Chỉ gửi khóa công khai trong trường public_key_pem; không được gửi khóa bí mật tới API.',
 'Public key cần SPKI PEM RSA-3072 hợp lệ.':'Khóa công khai cần đúng định dạng SPKI PEM và là khóa RSA-3072 hợp lệ.',
 'File ID không hợp lệ.':'Mã định danh tệp không hợp lệ.',
 'Metadata, kích thước, AAD hoặc khóa người nhận không hợp lệ.':'Siêu dữ liệu, kích thước, AAD hoặc khóa của người nhận không hợp lệ.',
 'File ID đã tồn tại.':'Mã định danh tệp đã tồn tại.',
 'File ID đã tồn tại trên storage.':'Mã định danh tệp đã tồn tại trong kho lưu trữ.',
 'Người nhận hoặc khóa không hợp lệ; xác minh lại fingerprint.':'Người nhận hoặc khóa không hợp lệ. Hãy xác minh lại dấu vân tay khóa.',
 'Actor ID không hợp lệ.':'Mã định danh người thực hiện không hợp lệ.',
 'Local mode chỉ cho phép loopback. Dùng HTTPS lab mode cho VM.':'Chế độ cục bộ chỉ cho phép địa chỉ loopback. Khi chạy trên máy ảo, hãy dùng HTTPS ở chế độ thực nghiệm.',
 'HTTPS required.':'Phải sử dụng kết nối HTTPS ở chế độ này.',
 'Origin không được phép.':'Nguồn gửi yêu cầu không nằm trong danh sách được phép.',
 'CSRF token không hợp lệ. Tải lại trang.':'Mã chống CSRF không hợp lệ. Vui lòng tải lại trang và thử lại.',
 'Stored ciphertext differs; authorized decrypt restores SHA-256':'Dữ liệu lưu là bản mã; giải mã hợp lệ khôi phục đúng SHA-256 gốc.',
 'GCM rejects modified ciphertext and tag':'GCM từ chối bản mã và thẻ xác thực đã bị sửa.',
 'HTTP 403, no ciphertext, denied audit':'HTTP 403, không trả bản mã và ghi nhật ký từ chối.',
 'RSA-OAEP rejects wrong private key':'RSA-OAEP từ chối khóa bí mật không phù hợp.',
}
for name in ('api.py','__init__.py','validation.py'):
    file=ROOT/'backend'/'app'/name;text=file.read_text(encoding='utf-8')
    for before,after in backend.items():text=text.replace(before,after)
    file.write_text(text,encoding='utf-8')

nav={'Key Management':'Quản lý khóa','Shared With Me':'Được chia sẻ với tôi','Shared By Me':'Tôi đã chia sẻ','My Files':'Tệp của tôi','Encrypt & Upload':'Mã hóa và tải lên','Encrypt & upload':'Mã hóa và tải lên','Security Lab':'Phòng thử nghiệm bảo mật','Performance analytics':'Phân tích hiệu năng','Performance':'Đánh giá hiệu năng','Audit Logs':'Nhật ký kiểm toán','Account Settings':'Cài đặt tài khoản','System Architecture':'Kiến trúc hệ thống','Import private key':'Nhập khóa bí mật','Download & decrypt':'Tải xuống và giải mã','Reset workspace':'Làm mới thử nghiệm','Run browser benchmark':'Đo hiệu năng trên trình duyệt','Run Test':'Chạy thử nghiệm','Run KB':'Chạy KB','Retired':'Ngừng dùng cho tệp mới','DM Sans':'Be Vietnam Pro'}
for file in [ROOT/'README.md',*(ROOT/'docs').glob('*.md'),*(ROOT/'deployment').rglob('README.md')]:
    if file.name=='PROJECT_REQUIREMENTS.vi.md':continue
    text=file.read_text(encoding='utf-8')
    for before,after in nav.items():text=text.replace(before,after)
    file.write_text(text,encoding='utf-8')
print('Updated Vietnamese test locators, API messages and documentation labels.')
