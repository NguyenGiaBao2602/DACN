import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  ShieldCheck,
  LockKeyhole,
  KeyRound,
  CloudUpload,
  FileCheck2,
  ScanLine,
  ChevronRight,
  Network,
} from "lucide-react";
import { Brand, Badge } from "../components/UI";
import { Architecture } from "../components/Architecture";
import { useVault } from "../contexts/VaultContext";
export default function Landing() {
  const { user } = useVault();
  return (
    <div className="landing">
      <div className="landing-grid" />
      <nav className="landing-nav">
        <Link to="/" className="brand-link">
          <Brand />
        </Link>
        <div>
          <a href="#how-it-works">Cách hoạt động</a>
          <a href="#architecture">Kiến trúc</a>
          <a href="#security">Bảo mật</a>
        </div>
        <Link className="btn btn-small" to={user ? "/app/overview" : "/login"}>
          {user ? "Vào không gian làm việc" : "Đăng nhập"}
          <ArrowUpRight size={15} />
        </Link>
      </nav>
      <section className="hero">
        <div className="hero-copy">
          <Badge tone="purple">
            <span className="status-dot" /> BẢO VỆ DỮ LIỆU, GIỮ QUYỀN RIÊNG TƯ
          </Badge>
          <h1>
            Bảo vệ tệp tin.
            <br />
            Làm chủ
            <br />
            <span>dữ liệu của bạn.</span>
          </h1>
          <p>
            Mã hóa tệp ngay trên thiết bị bằng AES-256-GCM và bọc khóa bằng
            RSA-OAEP. Chỉ người giữ đúng khóa bí mật mới có thể giải mã; máy chủ
            chỉ lưu bản mã và siêu dữ liệu.
          </p>
          <div className="hero-actions">
            <Link
              className="btn btn-primary btn-large"
              to={user ? "/app/overview" : "/register"}
            >
              Bắt đầu sử dụng <ArrowRight size={18} />
            </Link>
            <a className="btn btn-ghost btn-large" href="#architecture">
              Khám phá kiến trúc <ArrowUpRight size={17} />
            </a>
          </div>
          <div className="hero-trust">
            <span>
              <ShieldCheck size={16} /> Mã hóa tại máy khách
            </span>
            <span>
              <KeyRound size={16} /> Bạn tự giữ khóa
            </span>
          </div>
        </div>
        <div
          className="vault-scene"
          aria-label="Minh họa kho lưu trữ tệp đã mã hóa"
        >
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <div className="orbit orbit-three" />
          <div className="scene-grid" />
          <div className="floating-chip chip-one">
            <FileCheck2 size={19} />
            <div>
              confidential_report.pdf<small>Đã mã hóa trên thiết bị</small>
            </div>
            <span className="tiny-check">✓</span>
          </div>
          <div className="vault-cube">
            <div className="vault-face">
              <div className="vault-corner top-left" />
              <div className="vault-corner top-right" />
              <div className="vault-corner bottom-left" />
              <div className="vault-corner bottom-right" />
              <div className="vault-emblem">
                <ShieldCheck size={93} strokeWidth={1} />
              </div>
              <div className="vault-dots">
                <i />
                <i />
                <i />
                <i />
                <i />
                <i />
              </div>
              <small>SECUREVAULT</small>
              <div className="vault-scan" />
            </div>
          </div>
          <div className="floating-chip chip-two">
            <span className="green-lock">
              <LockKeyhole size={18} />
            </span>
            <div>
              Bảo vệ bằng mã hóa đầu cuối<small>AES-256-GCM · RSA-3072</small>
            </div>
          </div>
          <div className="scene-caption">
            <span className="status-dot" /> CHỈ KHÓA PHÙ HỢP MỚI GIẢI MÃ ĐƯỢC
          </div>
        </div>
      </section>
      <div className="algorithm-strip">
        <span>BẢO VỆ TRÊN TỪNG LỚP</span>
        <strong>
          AES-256-GCM<small>Mã hóa có xác thực</small>
        </strong>
        <strong>
          RSA-3072<small>Bọc khóa phiên an toàn</small>
        </strong>
        <strong>
          SHA-256<small>Kiểm tra tính toàn vẹn</small>
        </strong>
        <strong>
          HTTPS / TLS<small>Bảo vệ đường truyền</small>
        </strong>
      </div>
      <section id="how-it-works" className="landing-section">
        <div className="section-label">DỄ SỬ DỤNG. RÕ CƠ CHẾ BẢO VỆ.</div>
        <h2>Từ thiết bị của bạn đến đúng người nhận.</h2>
        <p>Bốn bước để mã hóa, truyền và khôi phục tệp an toàn.</p>
        <div className="steps-grid">
          {[
            [
              ScanLine,
              "01",
              "Xác minh người nhận",
              "Đối chiếu dấu vân tay khóa công khai với người nhận qua kênh tin cậy, độc lập với máy chủ.",
            ],
            [
              LockKeyhole,
              "02",
              "Mã hóa tại thiết bị",
              "Mỗi tệp được bảo vệ bằng một khóa AES-256 mới, được sinh và sử dụng ngay trong trình duyệt.",
            ],
            [
              CloudUpload,
              "03",
              "Truyền bản mã an toàn",
              "Máy chủ chỉ nhận bản mã, siêu dữ liệu và khóa phiên đã được bọc bằng RSA.",
            ],
            [
              FileCheck2,
              "04",
              "Giải mã và xác minh",
              "Người nhận mở khóa tại máy, xác minh thẻ GCM và khôi phục tệp sau khi kiểm tra thành công.",
            ],
          ].map(([Icon, n, title, text]) => {
            const I = Icon as typeof ScanLine;
            return (
              <div className="step-card" key={String(n)}>
                <div>
                  <I size={24} />
                  <span>{String(n)}</span>
                </div>
                <h3>{String(title)}</h3>
                <p>{String(text)}</p>
              </div>
            );
          })}
        </div>
      </section>
      <section
        id="architecture"
        className="landing-section architecture-section"
      >
        <div className="section-label">
          RANH GIỚI TIN CẬY ĐƯỢC THIẾT KẾ RÕ RÀNG
        </div>
        <h2>Một quy trình, ba thành phần độc lập.</h2>
        <p>Máy chủ lưu trữ không cần giữ khóa bí mật để vận hành kho tệp.</p>
        <Architecture />
      </section>
      <section id="security" className="landing-section">
        <div className="section-label">CÓ THỂ KIỂM CHỨNG</div>
        <h2>Bảo mật được kiểm tra bằng phép thử thật.</h2>
        <div className="feature-grid">
          <div>
            <ShieldCheck />
            <h3>Xác thực trước khi chấp nhận</h3>
            <p>
              GCM phát hiện thay đổi ở bản mã hoặc siêu dữ liệu được ràng buộc
              bằng AAD trước khi tạo tệp đầu ra.
            </p>
          </div>
          <div>
            <KeyRound />
            <h3>Bạn giữ khóa. Bạn kiểm soát.</h3>
            <p>
              Khóa bí mật PKCS#8 được bảo vệ bằng mật khẩu và chỉ nằm ở máy
              khách tin cậy; lịch sử khóa được giữ khi xoay khóa.
            </p>
          </div>
          <div>
            <Network />
            <h3>Bằng chứng từ thực nghiệm</h3>
            <p>
              Chạy bốn kịch bản bảo mật với dữ liệu riêng và đo hiệu năng mã hóa
              thực tế theo từng môi trường.
            </p>
          </div>
        </div>
        <div className="landing-cta">
          <div>
            <h2>Bắt đầu bảo vệ tệp của bạn.</h2>
            <p>
              Mở không gian làm việc để tạo khóa, mã hóa và chia sẻ tệp đúng
              người nhận.
            </p>
          </div>
          <Link
            className="btn btn-primary btn-large"
            to={user ? "/app/overview" : "/register"}
          >
            Vào SecureVault <ChevronRight size={20} />
          </Link>
        </div>
      </section>
      <footer className="landing-footer">
        <Brand />
        <span>Flask · React · Web Crypto · SQLite</span>
        <small>
          Kỹ thuật bảo mật và bảo vệ dữ liệu · Phiên bản thực nghiệm cục bộ
        </small>
      </footer>
    </div>
  );
}
