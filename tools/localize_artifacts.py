"""Việt hóa sơ đồ và thông báo vận hành, không sửa mã giao thức mật mã."""
from pathlib import Path
import xml.etree.ElementTree as ET
ROOT=Path(__file__).resolve().parents[1]
svg=ROOT/'frontend'/'public'/'architecture.svg'
tree=ET.parse(svg)
translations={
 'SecureVault · Three clear trust boundaries':'SecureVault · Ba ranh giới tin cậy',
 'Host-only lab 192.168.56.0/24 · HTTPS required · private keys remain on trusted clients':'Mạng Host-only 192.168.56.0/24 · HTTPS bắt buộc · Khóa bí mật chỉ ở máy khách tin cậy',
 'VM1 · TRUSTED SENDER':'VM1 · MÁY GỬI TIN CẬY','VM2 · STORAGE + API':'VM2 · LƯU TRỮ VÀ API','VM3 · TRUSTED RECEIVER':'VM3 · MÁY NHẬN TIN CẬY',
 'Client-side encryption':'Mã hóa tại máy khách','Ciphertext vault':'Kho tệp mã hóa','Local decryption':'Giải mã tại thiết bị',
 'Verify public key fingerprint':'Xác minh dấu vân tay khóa công khai','AES-256-GCM + RSA-OAEP':'AES-256-GCM + RSA-OAEP',
 'Flask · SQLite · per-file ACL':'Flask · SQLite · quyền trên từng tệp','No AES or private RSA keys':'Không giữ khóa AES hoặc khóa bí mật RSA',
 'Encrypted PKCS8 key custody':'Giữ khóa PKCS#8 đã được mã hóa','OAEP unwrap · GCM verify':'Mở bọc OAEP · xác thực GCM',
 'Plaintext remains on client':'Bản rõ chỉ ở phía máy khách','Only ciphertext + public metadata':'Chỉ lưu bản mã và siêu dữ liệu',
 'Private key never uploaded':'Không tải khóa bí mật lên máy chủ',
 'Clients are independently distributed. Fingerprints require an independent trusted channel. Revocation cannot recall downloaded copies.':'Máy khách được phân phối độc lập. Xác minh dấu vân tay qua kênh tin cậy. Thu hồi không xóa được bản sao đã tải.',
}
for node in tree.iter():
    if node.text in translations:node.text=translations[node.text]
    if node.get('font-size')=='23':node.set('font-size','21')
    if node.get('aria-label'):node.set('aria-label','Sơ đồ ba máy ảo và ranh giới tin cậy của SecureVault')
ET.register_namespace('','http://www.w3.org/2000/svg');tree.write(svg,encoding='utf-8',xml_declaration=False)
messages={
 'Setup complete. Run: .\\scripts\\start.ps1':'Cài đặt hoàn tất. Chạy ứng dụng bằng: .\\scripts\\start.ps1',
 'Python 3.11+ is required.':'Cần cài Python phiên bản 3.11 trở lên.',
 'Run scripts/setup.ps1 first.':'Hãy chạy scripts/setup.ps1 để cài đặt trước.',
 'Python dependency installation failed.':'Cài đặt thư viện Python thất bại.',
 'Node dependency installation failed.':'Cài đặt thư viện giao diện thất bại.',
 'Database migration failed.':'Cập nhật cấu trúc cơ sở dữ liệu thất bại.',
 'Frontend build failed.':'Biên dịch giao diện thất bại.',
 'Demo seed failed.':'Khởi tạo dữ liệu mẫu thất bại.',
 'Port $taskPort is already in use. Stop the existing instance first.':'Cổng $taskPort đang được sử dụng. Hãy dừng phiên chạy hiện tại trước.',
 'Startup failed; inspect runtime/logs.':'Không khởi động được ứng dụng. Kiểm tra nhật ký trong runtime/logs.',
 'No script-managed processes found.':'Không có tiến trình nào do tập lệnh khởi động đang được quản lý.',
 'SecureVault processes stopped.':'Đã dừng các tiến trình SecureVault.',
 'Demo reset failed.':'Đặt lại dữ liệu mẫu thất bại.',
 'Migration failed.':'Cập nhật cấu trúc cơ sở dữ liệu thất bại.',
 'Demo reset. Sign out and clear any previously unlocked key on each browser.':'Đã đặt lại dữ liệu mẫu. Hãy đăng xuất trên các trình duyệt và nạp lại đúng khóa bí mật mẫu mới.',
 'Python tests failed.':'Bộ kiểm thử Python có phép thử thất bại.',
 'Security scenarios failed.':'Có kịch bản bảo mật chưa đạt.',
 'Browser installation failed.':'Cài đặt trình duyệt kiểm thử thất bại.',
 'E2E tests failed. Start the local servers first.':'Kiểm thử đầu cuối thất bại. Kiểm tra xem máy chủ và giao diện đã chạy chưa.',
 'Advanced browser tests failed.':'Kiểm thử giao diện nâng cao có lỗi.',
 'Browser/Python interoperability checks failed.':'Kiểm tra tương thích giữa trình duyệt và Python thất bại.',
 'API: http://127.0.0.1:5000/api/health | Stop: .\\scripts\\stop.ps1':'API: http://127.0.0.1:5000/api/health | Dừng ứng dụng: .\\scripts\\stop.ps1',
}
for file in (ROOT/'scripts').glob('*.ps1'):
    text=file.read_text(encoding='utf-8-sig')
    for before,after in messages.items():text=text.replace(before,after)
    # Windows PowerShell 5.1 cần BOM để đọc chính xác tiếng Việt trong mã nguồn.
    file.write_text(text,encoding='utf-8-sig')
print('Localized SVG and Windows script messages.')
