import {
  Laptop,
  Server,
  KeyRound,
  LockKeyhole,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
export function Architecture({ compact = false }: { compact?: boolean }) {
  return (
    <div className={"architecture " + (compact ? "compact" : "")}>
      <div className="arch-node">
        <span className="arch-icon cyan">
          <Laptop size={28} />
        </span>
        <small>MÁY GỬI TIN CẬY</small>
        <h3>Người gửi</h3>
        <code>192.168.56.11</code>
        <p>
          Sinh khóa AES ngẫu nhiên
          <br />
          Mã hóa tại máy · chọn người nhận bằng username
        </p>
        <span className="arch-label">
          <ShieldCheck size={13} /> Bản rõ chỉ ở phía máy khách
        </span>
      </div>
      <div className="arch-line">
        <LockKeyhole size={15} />
        <span>HTTPS</span>
        <div />
        <ArrowRight size={18} />
      </div>
      <div className="arch-node storage">
        <span className="arch-icon violet">
          <Server size={28} />
        </span>
        <small>MÁY CHỦ LƯU TRỮ VÀ ỨNG DỤNG</small>
        <h3>Kho tệp mã hóa</h3>
        <code>192.168.56.12</code>
        <p>
          Flask API · tra cứu username / khóa hoạt động
          <br />
          SQLite · kiểm soát quyền và lưu bản mã
        </p>
        <span className="arch-label">
          <LockKeyhole size={13} /> Không giữ khóa giải mã tệp
        </span>
      </div>
      <div className="arch-line">
        <LockKeyhole size={15} />
        <span>HTTPS</span>
        <div />
        <ArrowRight size={18} />
      </div>
      <div className="arch-node">
        <span className="arch-icon emerald">
          <KeyRound size={28} />
        </span>
        <small>MÁY NHẬN TIN CẬY</small>
        <h3>Người nhận</h3>
        <code>192.168.56.13</code>
        <p>
          Mở khóa bí mật PKCS#8 đã mã hóa
          <br />
          Mở bọc khóa · xác minh thẻ GCM
        </p>
        <span className="arch-label">
          <ShieldCheck size={13} /> Khóa bí mật chỉ ở máy nhận
        </span>
      </div>
    </div>
  );
}
