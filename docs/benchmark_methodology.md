# Phương pháp benchmark

Chạy trên client/host đo độc lập, không đưa chức năng giải mã hay tạo RSA private key vào service VM2.

```powershell
.\.venv\Scripts\python.exe tools/benchmark.py
```

Sinh 3 loại payload tổng hợp: TXT ASCII, bytes có prefix PDF (không đo render PDF), binary CSPRNG. Mỗi loại: 1, 10, 50 **MiB** (2^20 byte); mỗi cấu hình tối thiểu 5 lần = 45 dòng. Mỗi workload Python có warm-up không tính giờ. RSA-3072 pair sinh trước phép đo; AES key/nonce mới mỗi lần.

Đo bằng `perf_counter_ns`: AES encryption, OAEP wrap, OAEP unwrap, AES decryption. Total là tổng bốn giai đoạn; throughput = số MiB / giây AES encryption. GCM overhead raw = 16 byte tag. JSON package có thêm base64, manifest, metadata, nonce và wrapped keys; UI upload báo kích thước gói encrypted payload riêng, không được diễn giải raw 16 byte là toàn bộ package overhead.

Đối chiếu recovered bytes với original ngoài khoảng đo. Không tính I/O đĩa, network, key generation, PBKDF2 hoặc SHA-256 vào throughput AES. Môi trường lưu OS, CPU, core count, architecture, Python/cryptography versions, source và phương pháp; timestamp là thời điểm ghi mỗi row vào database.

Trong UI, Demo Admin có thể **Đo hiệu năng trên trình duyệt**: Web Crypto đo 45 cấu hình tương đương nhưng không có warm-up riêng; phép AES decrypt bao gồm import AES key. Các kết quả tách bằng environment (`Python cryptography`, `WebCrypto`) và loại payload; không gộp hai runtime để kết luận tốc độ thuật toán. Browser UI ghi user agent và hardwareConcurrency; sleep(0) nhường render, không nằm trong thời gian đo. Browser batch có thể hủy trước lưu; không ghi kết quả chưa hoàn tất.

Biểu đồ dùng median theo size. Bảng summary có min/median/max/mean/population standard deviation. Card median tổng hợp cả ba size được ghi nhãn rõ; dùng bảng theo size để so sánh. CSV API và file CLI chứa từng dòng gốc và thông tin môi trường.

Kết quả đã đo nằm trong `artifacts/benchmarks/python-runs.json`, `.csv` và database. Chúng mô tả máy chạy phép thử cụ thể, không phải cam kết hiệu năng sản phẩm.
