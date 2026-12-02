import { useState } from "react";
import { Link, useNavigate, Navigate } from "react-router-dom";
import {
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  LoaderCircle,
  LockKeyhole,
} from "lucide-react";
import { Brand } from "../components/UI";
import { useVault } from "../contexts/VaultContext";
import { send } from "../services/api";
import { z } from "zod";
const passwordSchema = z
  .string()
  .min(12)
  .max(128)
  .regex(/[a-z]/)
  .regex(/[A-Z]/)
  .regex(/[0-9]/);
export default function Auth({ register = false }: { register?: boolean }) {
  const { user, login, notify, authError } = useVault(),
    navigate = useNavigate(),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [name, setName] = useState(""),
    [username, setUsername] = useState(""),
    [show, setShow] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  if (user) return <Navigate to="/app/overview" replace />;
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (!z.email().safeParse(email).success)
        throw new Error("Email không hợp lệ.");
      if (register) {
        if (!passwordSchema.safeParse(password).success)
          throw new Error(
            "Mật khẩu cần 12–128 ký tự, có chữ hoa, chữ thường và số.",
          );
        await send("/auth/register", {
          email,
          password,
          full_name: name,
          username,
        });
        notify("Tài khoản đã được tạo.");
      }
      await login(email, password);
      navigate("/app/overview");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const strength = [
    password.length >= 12,
    /[a-z]/.test(password),
    /[A-Z]/.test(password),
    /[0-9]/.test(password),
  ].filter(Boolean).length;
  const showDemoAccounts =
    import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO_ACCOUNTS === "true";
  return (
    <div className="auth-page">
      <div className="auth-art">
        <Link to="/" className="brand-link">
          <Brand />
        </Link>
        <div className="auth-message">
          <span className="section-label">BẢO VỆ QUYỀN RIÊNG TƯ</span>
          <h1>
            Tệp của bạn cần
            <br />
            được bảo vệ tốt hơn.
          </h1>
          <p>
            Mã hóa thực tế. Ranh giới tin cậy rõ ràng.
            <br />
            Kho tệp trao quyền kiểm soát cho bạn.
          </p>
          <div className="auth-lock">
            <LockKeyhole size={84} strokeWidth={1} />
          </div>
          <div className="auth-protocol">
            <ShieldCheck size={19} /> AES-256-GCM <i /> RSA-OAEP / SHA-256
          </div>
        </div>
        <small>SECUREVAULT · THỰC NGHIỆM BẢO MẬT DỮ LIỆU</small>
      </div>
      <div className="auth-form-area">
        <Link className="back-link" to="/">
          ← Về trang chủ SecureVault
        </Link>
        <div className="auth-form-inner">
          <div className="eyebrow">KHÔNG GIAN LÀM VIỆC AN TOÀN</div>
          <h1>
            {register ? "Tạo tài khoản của bạn" : "Chào mừng bạn trở lại."}
          </h1>
          <p>
            {register
              ? "Tạo tài khoản để bắt đầu quản lý, mã hóa và chia sẻ tệp an toàn."
              : "Đăng nhập để truy cập kho tệp đã mã hóa của bạn."}
          </p>
          <form onSubmit={submit}>
            {register && (
              <>
                <label>
                  Họ và tên
                  <input
                    required
                    maxLength={100}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                  />
                </label>
                <label>
                  Tên đăng nhập
                  <input
                    required
                    pattern="[a-z0-9_.\-]{3,40}"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    autoComplete="username"
                  />
                </label>
              </>
            )}
            <label>
              Địa chỉ email
              <input
                required
                type="email"
                autoComplete="email"
                placeholder="ban@congty.example"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label>
              Mật khẩu
              <div className="password-input">
                <input
                  required
                  type={show ? "text" : "password"}
                  value={password}
                  maxLength={128}
                  autoComplete={register ? "new-password" : "current-password"}
                  placeholder="Nhập mật khẩu đăng nhập"
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  aria-label={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  onClick={() => setShow(!show)}
                >
                  {show ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>
            {register && (
              <div className="password-strength">
                <div>
                  {[1, 2, 3, 4].map((n) => (
                    <i key={n} className={strength >= n ? "filled" : ""} />
                  ))}
                </div>
                <small>
                  Tối thiểu 12 ký tự, gồm chữ hoa, chữ thường và chữ số
                </small>
              </div>
            )}
            {(error || authError) && (
              <p className="form-error" role="alert">
                {error || authError}
              </p>
            )}
            <button className="btn btn-primary full-width" disabled={busy}>
              {busy ? (
                <LoaderCircle className="spin" size={18} />
              ) : (
                <>
                  {register ? "Tạo tài khoản" : "Đăng nhập vào kho tệp"}
                  <ArrowRight size={18} />
                </>
              )}
            </button>
          </form>
          <p className="auth-switch">
            {register ? "Bạn đã có tài khoản?" : "Bạn chưa có tài khoản?"}{" "}
            <Link to={register ? "/login" : "/register"}>
              {register ? "Đăng nhập" : "Đăng ký tài khoản"}
            </Link>
          </p>
          {showDemoAccounts && !register && (
            <div className="demo-accounts">
              <div>
                <span className="badge purple">DỮ LIỆU MẪU</span> Chọn tài khoản
                thực nghiệm
              </div>
              <div>
                {["Alice", "Bob", "Mallory", "Admin"].map((n) => (
                  <button
                    key={n}
                    onClick={() => {
                      setEmail(n.toLowerCase() + "@securevault.test");
                      setPassword("VaultDemo!2026Strong");
                    }}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <small>
                Chỉ dùng để phát triển và trình diễn · dữ liệu tổng hợp
              </small>
            </div>
          )}
          <div className="auth-bottom">
            <LockKeyhole size={13} /> Khóa bí mật của bạn không được gửi đến máy
            chủ lưu trữ.
          </div>
        </div>
      </div>
    </div>
  );
}
