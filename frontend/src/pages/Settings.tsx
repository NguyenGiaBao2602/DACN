import { roleLabel } from "../lib/presentation";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  UserRound,
  LockKeyhole,
  Sun,
  Moon,
  ShieldCheck,
  Save,
  LoaderCircle,
  KeyRound,
} from "lucide-react";
import { useVault } from "../contexts/VaultContext";
import { send } from "../services/api";
import { PageTitle, Panel, Badge, SecurityNote } from "../components/UI";
export default function Settings() {
  const { user, refresh, notify, theme, toggleTheme, localKey, setLocalKey } =
      useVault(),
    qc = useQueryClient(),
    [name, setName] = useState(user?.full_name || ""),
    [current, setCurrent] = useState(""),
    [next, setNext] = useState(""),
    [confirm, setConfirm] = useState(""),
    [busy, setBusy] = useState(""),
    [error, setError] = useState("");
  async function submit(kind: string, e: React.FormEvent) {
    e.preventDefault();
    setBusy(kind);
    setError("");
    try {
      if (kind === "profile") {
        await send("/auth/profile", { full_name: name }, "PUT");
        await refresh();
        notify("Đã cập nhật tên hiển thị.");
      } else {
        if (next !== confirm) throw new Error("Mật khẩu xác nhận chưa khớp.");
        await send(
          "/auth/password",
          { current_password: current, new_password: next },
          "PUT",
        );
        setCurrent("");
        setNext("");
        setConfirm("");
        notify("Đã đổi mật khẩu; các phiên đăng nhập khác bị vô hiệu hóa.");
      }
      qc.invalidateQueries();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  }
  return (
    <>
      <PageTitle
        eyebrow="QUẢN LÝ TÀI KHOẢN VÀ TÙY CHỌN"
        title="Cài đặt tài khoản"
        description="Cập nhật thông tin cá nhân, giao diện và bảo mật phiên làm việc."
      />
      <div className="settings-layout">
        <div>
          <Panel
            title="Thông tin cá nhân"
            subtitle="Thông tin hiển thị trong không gian làm việc"
            action={<UserRound size={20} />}
          >
            <form onSubmit={(e) => submit("profile", e)}>
              <label>
                Họ và tên
                <input
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <div className="two-col">
                <label>
                  Email
                  <input readOnly value={user?.email} />
                </label>
                <label>
                  Tên đăng nhập
                  <input readOnly value={user?.username} />
                </label>
              </div>
              <button className="btn btn-primary" disabled={!!busy}>
                {busy === "profile" ? (
                  <LoaderCircle className="spin" size={16} />
                ) : (
                  <Save size={16} />
                )}
                Lưu thông tin
              </button>
            </form>
          </Panel>
          <Panel
            className="mt"
            title="Đổi mật khẩu đăng nhập"
            subtitle="Dùng từ 12 đến 128 ký tự, có chữ hoa, chữ thường và chữ số"
            action={<LockKeyhole size={20} />}
          >
            <form onSubmit={(e) => submit("password", e)}>
              <label>
                Mật khẩu hiện tại
                <input
                  required
                  type="password"
                  maxLength={128}
                  autoComplete="current-password"
                  value={current}
                  onChange={(e) => setCurrent(e.target.value)}
                />
              </label>
              <div className="two-col">
                <label>
                  Mật khẩu mới
                  <input
                    type="password"
                    minLength={12}
                    maxLength={128}
                    required
                    autoComplete="new-password"
                    value={next}
                    onChange={(e) => setNext(e.target.value)}
                  />
                </label>
                <label>
                  Xác nhận mật khẩu mới
                  <input
                    type="password"
                    minLength={12}
                    maxLength={128}
                    required
                    autoComplete="new-password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                  />
                </label>
              </div>
              <button className="btn" disabled={!!busy}>
                {busy === "password" ? (
                  <LoaderCircle className="spin" size={16} />
                ) : (
                  <LockKeyhole size={16} />
                )}
                Cập nhật mật khẩu
              </button>
            </form>
            <SecurityNote>
              Đổi mật khẩu đăng nhập không làm thay đổi mật khẩu bảo vệ tệp khóa
              bí mật đã xuất. Hai mật khẩu này có mục đích riêng.
            </SecurityNote>
          </Panel>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
        </div>
        <div>
          <Panel title="Giao diện" subtitle="Chọn chế độ phù hợp khi làm việc">
            <div className="theme-choices">
              <button
                className={theme === "dark" ? "active" : ""}
                onClick={() => {
                  if (theme !== "dark") toggleTheme();
                }}
              >
                <Moon size={26} />
                <span>Chế độ tối</span>
              </button>
              <button
                className={theme === "light" ? "active" : ""}
                onClick={() => {
                  if (theme !== "light") toggleTheme();
                }}
              >
                <Sun size={26} />
                <span>Chế độ sáng</span>
              </button>
            </div>
          </Panel>
          <Panel
            className="mt"
            title="Bảo mật phiên làm việc"
            subtitle="Trạng thái khóa bí mật trên thiết bị này"
          >
            <div className="session-status">
              <KeyRound size={23} />
              <div>
                <h4>
                  {localKey ? "Khóa bí mật đang mở" : "Khóa bí mật đang khóa"}
                </h4>
                <p>
                  {localKey
                    ? "Chỉ trong bộ nhớ · tự khóa sau 15 phút không thao tác"
                    : "Nhập PIN 6 số đã đăng ký khi cần mở khóa bí mật."}
                </p>
              </div>
              <Badge tone={localKey ? "green" : "purple"}>
                {localKey ? "Đang mở" : "Đã khóa"}
              </Badge>
            </div>
            {localKey && (
              <button
                className="btn full-width"
                onClick={() => {
                  setLocalKey(null);
                  notify(
                    "Đã đóng phiên sử dụng khóa bí mật trên thiết bị này.",
                  );
                }}
              >
                <LockKeyhole size={16} />
                Khóa lại ngay
              </button>
            )}
            <SecurityNote>
              Mật khẩu đăng nhập được băm bằng Argon2id. Phiên dùng cookie
              HttpOnly, mã chống CSRF và có thời hạn hai giờ; cookie được bật
              Secure khi chạy HTTPS.
            </SecurityNote>
          </Panel>
          <div className="privacy-card">
            <ShieldCheck size={26} />
            <h3>Phân quyền minh bạch</h3>
            <p>
              {user?.role === "admin"
                ? "Bạn có thể xem nhật ký toàn hệ thống và nhập kết quả đo. Truy cập tệp vẫn cần quyền cụ thể; giải mã vẫn cần đúng khóa bí mật."
                : "Nhật ký cá nhân hiển thị thao tác của bạn. Quyền truy cập tệp được kiểm tra độc lập tại máy chủ, không chỉ ở giao diện."}
            </p>
            <Badge tone="purple">Vai trò: {roleLabel(user?.role)}</Badge>
          </div>
        </div>
      </div>
    </>
  );
}
