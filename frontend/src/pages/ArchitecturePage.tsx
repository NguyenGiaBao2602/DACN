import {
  Download,
  ShieldCheck,
  LockKeyhole,
  KeyRound,
  ArrowRight,
  FileKey2,
  Server,
  AlertTriangle,
} from "lucide-react";
import { PageTitle, Panel, Badge, SecurityNote } from "../components/UI";
import { Architecture } from "../components/Architecture";
export default function ArchitecturePage() {
  return (
    <>
      <PageTitle
        eyebrow="XÁC ĐỊNH RÕ RANH GIỚI TIN CẬY"
        title="Kiến trúc hệ thống"
        description="Kiến trúc ba máy: máy gửi mã hóa, máy chủ chỉ lưu bản mã, máy nhận giữ khóa bí mật và giải mã."
      >
        <a className="btn" download href="/architecture.svg">
          <Download size={16} />
          Tải sơ đồ SVG
        </a>
      </PageTitle>
      <Panel
        title="Luồng truyền tệp an toàn"
        subtitle="Mạng nội bộ Host-only · 192.168.56.0/24"
        action={<Badge tone="purple">MÔ HÌNH 3 MÁY ẢO</Badge>}
      >
        <Architecture />
        <div className="boundary-legend">
          <span>
            <i className="trusted-dot" />
            Mã nguồn máy khách tin cậy · giữ khóa tại thiết bị
          </span>
          <span>
            <i className="untrusted-dot" />
            Máy chủ chỉ thấy siêu dữ liệu và bản mã
          </span>
        </div>
      </Panel>
      <div className="architecture-details">
        <Panel title="Quy trình mã hóa" subtitle="Thực hiện tại VM1 / máy gửi">
          <ol className="protocol-list">
            <li>
              <FileKey2 />
              <div>
                <h4>Đọc tệp và tạo mã định danh</h4>
                <p>
                  Tạo UUID cho tệp; tính SHA-256 của bản gốc và đặt giá trị băm
                  vào phần thông tin được mã hóa.
                </p>
              </div>
            </li>
            <li>
              <LockKeyhole />
              <div>
                <h4>Mã hóa bằng AES-256-GCM</h4>
                <p>
                  Sinh khóa AES mới và nonce 96 bit cho từng tệp. Dữ liệu xác
                  thực bổ sung (AAD) ràng buộc mã tệp, phiên bản giao thức, tên,
                  loại MIME và kích thước.
                </p>
              </div>
            </li>
            <li>
              <KeyRound />
              <div>
                <h4>Bọc khóa phiên AES</h4>
                <p>
                  Dùng RSA-3072 với OAEP, SHA-256 và MGF1-SHA256. Trước đó cần
                  nhập username; backend tra cứu khóa công khai đang hoạt động
                  đã gắn với tài khoản đó.
                </p>
              </div>
            </li>
            <li>
              <Server />
              <div>
                <h4>Truyền bản mã tới máy chủ</h4>
                <p>
                  VM2 chỉ lưu bản mã, thẻ xác thực, nonce, siêu dữ liệu và các
                  khóa phiên đã được bọc.
                </p>
              </div>
            </li>
          </ol>
        </Panel>
        <Panel
          title="Quy trình giải mã"
          subtitle="Thực hiện tại VM3 / máy nhận"
        >
          <ol className="protocol-list">
            <li>
              <ShieldCheck />
              <div>
                <h4>Xác thực và kiểm tra quyền</h4>
                <p>
                  VM2 kiểm tra phiên đăng nhập và quyền truy cập từng tệp trước
                  khi trả gói bản mã.
                </p>
              </div>
            </li>
            <li>
              <KeyRound />
              <div>
                <h4>Mở đúng khóa bí mật</h4>
                <p>
                  Khóa PKCS#8 đã mã hóa nằm tại máy khách. Mật khẩu bảo vệ khóa
                  chỉ dùng để mở khóa trong bộ nhớ của phiên.
                </p>
              </div>
            </li>
            <li>
              <LockKeyhole />
              <div>
                <h4>Mở bọc khóa và xác thực bản mã</h4>
                <p>
                  RSA-OAEP mở bọc khóa AES. GCM từ chối khi khóa sai hoặc bản
                  mã, thẻ xác thực, AAD bị thay đổi.
                </p>
              </div>
            </li>
            <li>
              <FileKey2 />
              <div>
                <h4>Khôi phục sau khi xác minh</h4>
                <p>
                  Đối chiếu SHA-256 trong phần thông tin đã mã hóa; có thể bổ
                  sung giá trị băm gốc nhận qua kênh tin cậy trước khi lưu tệp.
                </p>
              </div>
            </li>
          </ol>
        </Panel>
      </div>
      <Panel
        className="mt"
        title="Giả định tin cậy và giới hạn bảo vệ"
        subtitle="Hiểu rõ hệ thống bảo vệ được điều gì và cần thêm điều kiện nào"
      >
        <div className="trust-grid">
          <div>
            <ShieldCheck />
            <h4>Phân phối máy khách tin cậy</h4>
            <p>
              VM1 và VM3 phải dùng bản máy khách đã kiểm tra, được phục vụ độc
              lập với VM2. Máy khách bị xâm nhập có thể làm lộ bản rõ và khóa;
              không tải JavaScript xử lý khóa từ máy chủ lưu trữ không tin cậy.
            </p>
          </div>
          <div>
            <AlertTriangle />
            <h4>Siêu dữ liệu vẫn hiển thị</h4>
            <p>
              Tên tệp, loại MIME, kích thước, danh tính và thời điểm thao tác
              vẫn hiển thị với máy chủ. Mã hóa không che giấu đặc điểm lưu lượng
              và không thay thế chữ ký số xác thực người gửi.
            </p>
          </div>
          <div>
            <KeyRound />
            <h4>Tin cậy backend phân phối khóa</h4>
            <p>
              Luồng username không xác minh fingerprint qua kênh độc lập.
              Backend bị xâm nhập có thể trả về khóa không thuộc người nhận;
              chỉ dùng khi tin cậy máy chủ và dữ liệu đăng ký khóa.
            </p>
          </div>
          <div>
            <LockKeyhole />
            <h4>Giới hạn của thu hồi quyền</h4>
            <p>
              Thu hồi quyền ngăn các lần tải tiếp theo từ máy chủ. Người nhận
              vẫn có thể giữ bản mã, bản rõ và khóa đã tải trước thời điểm thu
              hồi.
            </p>
          </div>
        </div>
      </Panel>
      <SecurityNote>
        HTTP cục bộ chỉ được dùng qua địa chỉ loopback để phát triển. Khi triển
        khai ba máy ảo, cả giao diện máy khách và API cần HTTPS với chứng chỉ
        được tin cậy; Web Crypto yêu cầu ngữ cảnh an toàn.
      </SecurityNote>
    </>
  );
}
