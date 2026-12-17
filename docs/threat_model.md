# Mô hình đe dọa

## Tài sản và giả định

Nội dung gốc, AES session keys, RSA private keys và passphrase được xử lý ở VM1/VM3 đáng tin cậy. VM2 lưu ciphertext, wrapped AES keys, public keys và metadata. TLS bảo vệ luồng truyền và xác thực endpoint bằng CA được tin cậy. User dùng trình duyệt cập nhật; host/extension/client bundle chưa bị xâm nhập.

## Các kiểm soát

| Nguy cơ | Kiểm soát | Bằng chứng |
|---|---|---|
| Đọc ổ đĩa server | Client AES-256-GCM, RSA-3072 wrapping | KB1; kiểm tra filesystem/database |
| Sửa ciphertext/tag/AAD | GCM 128-bit tag; AAD compact, trường cố định | KB2 + pytest + browser E2E |
| Truy cập chéo tài khoản/IDOR | Kiểm tra ACL trong mọi endpoint file | KB3; Mallory 403; admin cũng không bypass |
| Dùng khóa không phù hợp | RSA-OAEP SHA-256/MGF1-SHA256 | KB4; không xuất plaintext |
| Backend phân phối sai public key theo username | Backend chỉ trả khóa đang hoạt động gắn với tài khoản; API kiểm tra lại user/key/status lúc upload/share | API recipient lookup và grant validation; không bảo vệ khi chính backend bị xâm nhập |
| Mất file private key | PBES2/PBKDF2-HMAC-SHA256 600k + AES256-CBC | Import/export PKCS8 hai chiều |
| CSRF/session hijack | HttpOnly, Secure ở HTTPS, SameSite=Lax, CSRF token và origin whitelist, session_version, TTL 2 giờ | Integration tests |
| Brute force/DoS | Argon2id; giới hạn login theo account+IP và IP; API rate limit; quota 500 MiB/user; upload 50 MiB | Tests + cấu hình backend |
| Path traversal/metadata injection | UUID server paths, schema allowlist, length checks, MIME validation, React escaping, CSV formula neutralization | API tests |

## Giới hạn thực tế

- Không có chữ ký số xác thực người gửi. Ai có public key đều có thể tạo một gói mã hóa mới; GCM và encrypted-manifest hash không chứng minh nguồn gốc. Server bị kiểm soát hoàn toàn có thể thay toàn bộ gói. Dùng hash/chữ ký qua kênh tin cậy nếu cần xác thực nguồn gốc.
- Recipient lookup theo username tin cậy backend phân phối đúng public key đã gắn với tài khoản. Username và khóa hoạt động được tra cứu/kiểm tra ở server nhưng không xác minh độc lập người đang dùng username hoặc fingerprint khóa; backend bị xâm nhập có thể thay khóa trả về. Muốn chống rủi ro này cần xác minh fingerprint qua kênh độc lập.
- Metadata không được che giấu; traffic analysis, availability và ransomware trên host không nằm trong phạm vi bảo vệ nội dung của giải pháp.
- Server không thể kiểm tra rằng byte upload thực sự là ciphertext hợp lệ khi không có khóa. Client đáng tin cậy và kiểm thử luồng mã hóa là điều kiện cần; API chỉ kiểm tra cấu trúc.
- JavaScript bị thay thế, XSS trên trusted client hoặc extension độc hại có thể đọc khóa/cleartext. Vì vậy client được phục vụ độc lập với VM2. Build phân phối phải được kiểm tra ngoài kênh server lưu trữ.
- Thu hồi chặn tải sau thời điểm revoke. Không thu hồi được dữ liệu/khóa đã tải; người còn quyền có thể chia sẻ lại.
- Không thể khôi phục private key/passphrase bị mất. Xoay khóa không tự giải mã được dữ liệu gắn với khóa cũ.
- PKCS8 dùng định dạng PBES2 AES-CBC chuẩn để tương thích; không có MAC riêng. Không xem lỗi import thành công là bằng chứng file key không bị sửa. Sau import phải kiểm tra RSA modulus và fingerprint của key mong đợi.
- Khóa rõ chỉ giữ trong bộ nhớ phiên; JavaScript không bảo đảm xóa an toàn bộ nhớ do GC/CryptoKey. Auto-lock xóa tham chiếu sau 15 phút không tương tác; logout/lock cũng xóa tham chiếu. Không lưu private rõ trong localStorage/IndexedDB.
- Lab/browser benchmark reports là client-reported, không phải remote attestation. Python CLI và server ACL probe cung cấp phép kiểm chứng riêng.
- Rate-limit storage mặc định in-memory, phù hợp demo một process. Nhiều worker cần shared rate-limit storage; SQLite/quota hiện chưa nhằm phục vụ tải đồng thời lớn.
- Flask server và HTTPS static server trong repo dành cho lab, chưa qua penetration test độc lập hay hardening production. CA tự tạo chỉ dành cho môi trường lab.

## Nguồn tham khảo kỹ thuật

- [cryptography RSA/OAEP](https://cryptography.io/en/stable/hazmat/primitives/asymmetric/rsa/)
- [cryptography AEAD](https://cryptography.io/en/stable/hazmat/primitives/aead/)
- [Web Crypto encrypt](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/encrypt)
- [Flask web security](https://flask.palletsprojects.com/en/stable/web-security/)
- [RFC 8017 — PKCS #1](https://www.rfc-editor.org/rfc/rfc8017)
- [RFC 8018 — PKCS #5 / PBES2](https://www.rfc-editor.org/rfc/rfc8018)
