/** Nhãn tiếng Việt để hiển thị; mã giao thức/API và bằng chứng gốc giữ nguyên. */
const actions: Record<string, string> = {
  "account.register": "Đăng ký tài khoản",
  "account.profile_update": "Cập nhật thông tin cá nhân",
  "account.password_change": "Đổi mật khẩu đăng nhập",
  "auth.login": "Đăng nhập",
  "auth.logout": "Đăng xuất",
  "key.register": "Đăng ký khóa công khai",
  "key.rotate": "Xoay khóa công khai",
  "file.upload": "Tải bản mã lên",
  "file.download": "Tải gói bản mã",
  "file.access_denied": "Từ chối truy cập tệp",
  "file.share": "Chia sẻ tệp",
  "file.revoke": "Thu hồi quyền truy cập",
  "file.delete": "Xóa bản mã trên máy chủ",
  "decrypt.success": "Giải mã thành công",
  "decrypt.failure": "Giải mã thất bại",
  "integrity.failure": "Kiểm tra toàn vẹn thất bại",
  "benchmark.import": "Lưu kết quả đo hiệu năng",
  "lab.KB1": "Chạy KB1 · Kiểm tra kho lưu trữ",
  "lab.KB2": "Chạy KB2 · Phát hiện sửa đổi",
  "lab.KB3": "Chạy KB3 · Kiểm tra quyền truy cập",
  "lab.KB4": "Chạy KB4 · Kiểm tra sai khóa RSA",
};
const lookup = (map: Record<string, string>, value: string) =>
  map[value] || value;
export const actionLabel = (value: string) => lookup(actions, value);
export const resultLabel = (value: string) =>
  lookup(
    {
      Pass: "Đạt",
      Fail: "Không đạt",
      success: "Thành công",
      failure: "Thất bại",
      active: "Đang hoạt động",
      retired: "Ngừng dùng cho tệp mới",
      revoked: "Đã thu hồi",
    },
    value,
  );
export const roleLabel = (role?: string) =>
  role === "admin" ? "Quản trị viên" : "Người dùng";
export const sourceLabel = (source: unknown) =>
  lookup(
    {
      "client-reported": "Máy khách tự báo cáo",
      "client-reported-WebCrypto": "Web Crypto tại máy khách · tự báo cáo",
      "server-isolated-integration-test":
        "API máy chủ · kiểm thử tích hợp tách biệt",
      "independent-Python-CLI": "Công cụ Python độc lập",
      "independent-local-CLI": "Công cụ dòng lệnh cục bộ độc lập",
      client: "Máy khách",
    },
    String(source ?? "Chưa xác định"),
  );
export const runtimeLabel = (runtime: string) =>
  runtime === "Python cryptography"
    ? "Python · thư viện cryptography"
    : runtime === "WebCrypto"
      ? "Trình duyệt · Web Crypto"
      : runtime;
export const typeLabel = (mime: string) =>
  lookup(
    {
      pdf: "Tài liệu PDF",
      csv: "Bảng dữ liệu CSV",
      plain: "Văn bản",
      "octet-stream": "Tệp nhị phân",
    },
    mime,
  );
export const number = (value: number, digits = 0) =>
  new Intl.NumberFormat("vi-VN", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
export const expectedLabel = (code: string, fallback: string) =>
  (
    ({
      KB1: "Kho chỉ có bản mã; người có khóa hợp lệ khôi phục tệp trùng SHA-256.",
      KB2: "Từ chối bản mã và thẻ xác thực bị sửa; không tạo bản rõ đầu ra.",
      KB3: "Trả HTTP 403, không trả bản mã và ghi nhận nhật ký từ chối.",
      KB4: "Khóa bí mật RSA sai không mở bọc được khóa phiên AES.",
    }) as Record<string, string>
  )[code] || fallback;
