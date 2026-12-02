import { Link } from "react-router-dom";
import {
  BookOpen,
  KeyRound,
  ShieldCheck,
  CloudUpload,
  Download,
  ArrowRight,
  Info,
  Copy,
  FlaskConical,
} from "lucide-react";
import { PageTitle, Panel, Badge, SecurityNote } from "../components/UI";
import { useVault } from "../contexts/VaultContext";
const terms = [
  [
    "Bản rõ",
    "Nội dung gốc trước khi mã hóa, chỉ được xử lý tại máy khách tin cậy.",
  ],
  ["Bản mã", "Dữ liệu đã mã hóa. Máy chủ lưu bản mã thay vì nội dung gốc."],
  [
    "Khóa công khai",
    "Khóa RSA có thể cung cấp cho người gửi để bọc khóa phiên AES cho bạn.",
  ],
  [
    "Khóa bí mật",
    "Khóa RSA do bạn giữ, dùng để mở bọc khóa phiên. Không gửi khóa này tới máy chủ.",
  ],
  [
    "Dấu vân tay khóa",
    "Giá trị SHA-256 của khóa công khai SPKI. Phải đối chiếu qua kênh độc lập để xác minh khóa của người nhận.",
  ],
  [
    "Khóa phiên AES",
    "Khóa AES-256 được sinh riêng cho từng tệp. RSA-OAEP chỉ bọc khóa này, không mã hóa toàn bộ tệp.",
  ],
  [
    "Bọc / mở bọc khóa",
    "Bảo vệ khóa phiên bằng khóa công khai RSA / khôi phục khóa phiên bằng khóa bí mật tương ứng.",
  ],
  [
    "Nonce và thẻ xác thực",
    "Nonce 96 bit dùng cho mỗi lần mã hóa; thẻ GCM 128 bit giúp phát hiện bản mã hoặc AAD bị sửa.",
  ],
  [
    "AAD",
    "Dữ liệu xác thực bổ sung: ràng buộc mã tệp, phiên bản, tên, loại MIME và kích thước; được xác thực nhưng không mã hóa.",
  ],
  [
    "PKCS#8 / SPKI",
    "Định dạng xuất khóa bí mật / khóa công khai. Khóa bí mật trong SecureVault được bảo vệ bằng mật khẩu trước khi xuất.",
  ],
  [
    "MiB và MiB/s",
    "1 MiB = 1.048.576 byte; MiB/s là số MiB xử lý mỗi giây. Phân biệt với MB thập phân khi so sánh kết quả.",
  ],
];
const faqs = [
  [
    "Mật khẩu đăng nhập và PIN khóa bí mật có giống nhau không?",
    "Đây là hai thông tin khác nhau. Mật khẩu đăng nhập xác thực tài khoản với API. PIN 6 số mã hóa khóa bí mật trên thiết bị và chỉ được dùng để mở khóa trong kho tài khoản.",
  ],
  [
    "Vì sao tôi đã đăng nhập nhưng chưa giải mã được?",
    "Bạn cần cả quyền truy cập tệp và đúng khóa bí mật tương ứng với dấu vân tay của khóa đã bọc. Mở mục Quản lý khóa, nhập PIN 6 số đã đăng ký để mở khóa bí mật trong kho. Nếu tệp được gửi bằng phiên bản khóa cũ, phải mở đúng khóa bí mật cũ.",
  ],
  [
    "Tôi gửi tệp nhưng không tự giải mã lại được, vì sao?",
    "Nếu muốn tự giải mã tệp mình gửi, trước khi tải lên bạn cần mở khóa bí mật khớp với khóa công khai hiện hành của chính mình. Khi đó máy khách bọc thêm một bản khóa phiên cho bạn. Quyền sở hữu tệp tự nó không thay thế khóa giải mã.",
  ],
  [
    "Chỉ sao chép dấu vân tay trên màn hình đã đủ chưa?",
    "Chưa đủ. Hãy quét mã QR do người nhận hiển thị trên thiết bị của họ hoặc nhận dấu vân tay qua một kênh tin cậy độc lập. Không tự sao chép giá trị trên cùng trang rồi xác minh; máy chủ bị xâm nhập có thể cung cấp cả khóa lẫn dấu vân tay giả.",
  ],
  [
    "Thu hồi quyền có xóa được tệp đã tải của người nhận không?",
    "Không. Thu hồi ngăn tải tiếp từ máy chủ, nhưng không xóa được bản rõ, bản mã hoặc khóa người nhận đã tải trước đó. Người còn quyền truy cập cũng có thể chia sẻ lại.",
  ],
  [
    "Sau khi tạo khóa mới, tệp cũ có tự dùng khóa mới không?",
    "Không. Xoay khóa chỉ thay đổi khóa cho các lần gửi mới. Các gói cũ vẫn cần khóa bí mật tương ứng với khóa đã bọc trước đó.",
  ],
  [
    "Hệ thống có khôi phục được khóa hoặc PIN bị mất không?",
    "Nếu đã lưu mã khôi phục, hãy dùng mã đó trong Quản lý khóa → Quên PIN để đặt PIN mới mà vẫn giữ khóa bí mật. Nếu mất cả PIN lẫn mã khôi phục, không thể phục hồi khóa; quản trị viên cũng không có khóa giải mã dự phòng.",
  ],
  [
    "Vì sao máy chủ vẫn thấy tên và kích thước tệp?",
    "Phiên bản này bảo vệ nội dung tệp. Tên, loại MIME, kích thước, người gửi, người nhận và thời điểm vẫn là siêu dữ liệu phục vụ quản lý và có thể hiển thị với máy chủ.",
  ],
  [
    "SHA-256 trong gói mã hóa có xác thực người gửi không?",
    "Không. Nó giúp kiểm tra tính nhất quán của nội dung đã khôi phục. Nếu cần xác minh nguồn gốc, hãy nhận giá trị băm gốc hoặc chữ ký số qua kênh tin cậy độc lập. Phiên bản này chưa cung cấp chữ ký số người gửi.",
  ],
  [
    "Kết quả “máy khách tự báo cáo” có ý nghĩa gì?",
    "Phép giải mã, các kịch bản Web Crypto và benchmark trình duyệt chạy tại máy khách rồi gửi kết quả lên API. Những bản ghi này giúp trình diễn và đối chiếu, nhưng không phải chứng thực từ xa. Có thể kiểm chứng thêm bằng bộ kiểm thử Python độc lập.",
  ],
];
export default function Help() {
  const { notify } = useVault();
  return (
    <>
      <PageTitle
        eyebrow="TÀI LIỆU HƯỚNG DẪN TRONG ỨNG DỤNG"
        title="Sử dụng SecureVault từng bước"
        description="Từ tạo khóa, gửi tệp đến nhận và giải mã: hiểu rõ từng bước trước khi thao tác."
      />
      <div className="help-intro">
        <BookOpen size={30} />
        <div>
          <h2>Bắt đầu với đúng khóa và đúng người nhận</h2>
          <p>
            Bạn cần tài khoản để truy cập hệ thống; cần khóa bí mật tương ứng để
            giải mã. Nội dung tệp và khóa bí mật được xử lý tại thiết bị tin
            cậy.
          </p>
        </div>
        <Badge tone="purple">HƯỚNG DẪN TIẾNG VIỆT</Badge>
      </div>
      <nav className="help-anchors" aria-label="Mục lục hướng dẫn">
        <a href="#gui-tep">1. Gửi tệp</a>
        <a href="#nhan-tep">2. Nhận và giải mã</a>
        <a href="#chia-se">3. Chia sẻ và thu hồi</a>
        <a href="#thuat-ngu">4. Thuật ngữ</a>
        <a href="#cau-hoi">5. Câu hỏi thường gặp</a>
      </nav>
      <div className="help-workflows">
        <Panel
          title="1. Gửi một tệp đã mã hóa"
          subtitle="Thực hiện trên thiết bị của người gửi"
          action={<CloudUpload size={21} />}
        >
          <ol id="gui-tep" className="guide-steps">
            <li>
              <h4>Chuẩn bị người nhận</h4>
              <p>
                Người nhận đăng nhập, tạo cặp khóa RSA-3072 tại mục Quản lý khóa
                và đăng ký khóa công khai. Khóa bí mật đã mã hóa chỉ lưu trên
                thiết bị của họ.
              </p>
            </li>
            <li>
              <h4>Nhận mã xác minh qua kênh độc lập</h4>
              <p>
                Người nhận mở khóa đúng khóa bí mật trong Quản lý khóa rồi hiển
                thị QR. Quét QR trực tiếp từ thiết bị của người nhận; nếu không
                dùng camera, có thể nhận ảnh QR hoặc dấu vân tay qua kênh tin cậy
                khác. Không lấy mã từ chính trang chọn người nhận.
              </p>
            </li>
            <li>
              <h4>Mở khóa của bạn nếu muốn tự giải mã lại</h4>
              <p>
                Nhập khóa bí mật khớp với khóa công khai đang hoạt động của bạn.
                Hệ thống sẽ bọc thêm khóa phiên cho bạn khi tải tệp lên.
              </p>
            </li>
            <li>
              <h4>Chọn tệp và xác minh người nhận</h4>
              <p>
                Vào Mã hóa và tải lên, chọn một tệp tối đa 50 MiB và chọn người
                nhận. Quét QR người nhận cung cấp hoặc nhập dấu vân tay nhận độc
                lập, xác nhận đã đối chiếu rồi bấm Xác minh dấu vân tay khóa.
              </p>
            </li>
            <li>
              <h4>Mã hóa, gửi và kiểm tra kết quả</h4>
              <p>
                Bấm Mã hóa và tải lên. Các giai đoạn được cập nhật theo thao tác
                thật; phần trăm tải lên tính từ số byte truyền. Chỉ xem là hoàn
                tất khi máy chủ xác nhận đã lưu.
              </p>
            </li>
          </ol>
          <Link className="btn btn-primary" to="/app/upload">
            Bắt đầu gửi tệp <ArrowRight size={16} />
          </Link>
        </Panel>
        <Panel
          title="2. Nhận và giải mã tệp"
          subtitle="Thực hiện trên thiết bị của người nhận"
          action={<Download size={21} />}
        >
          <ol id="nhan-tep" className="guide-steps">
            <li>
              <h4>Mở khóa bí mật phù hợp</h4>
              <p>
                Vào Quản lý khóa → nhập PIN 6 số đã đăng ký để mở khóa bí mật được
                lưu trong kho tài khoản. Kiểm tra dấu vân tay của khóa đang mở.
              </p>
            </li>
            <li>
              <h4>Mở tệp được chia sẻ</h4>
              <p>
                Vào Được chia sẻ với tôi, chọn tệp rồi mở thẻ Giải mã. Nếu tệp
                dùng phiên bản khóa cũ, hãy nạp đúng khóa bí mật cũ trước khi
                tiếp tục.
              </p>
            </li>
            <li>
              <h4>Bổ sung giá trị băm đối chiếu khi cần</h4>
              <p>
                Nếu người gửi cung cấp SHA-256 gốc qua kênh tin cậy, nhập đủ 64
                ký tự hệ thập lục phân vào ô tùy chọn. Máy chủ không lưu công
                khai giá trị băm của nội dung gốc.
              </p>
            </li>
            <li>
              <h4>Tải và giải mã tại thiết bị</h4>
              <p>
                Bấm Tải xuống và giải mã tại máy. Máy khách mở bọc khóa AES, xác
                thực GCM và đối chiếu giá trị băm. Chỉ khi mọi bước thành công
                mới tạo tệp đầu ra.
              </p>
            </li>
            <li>
              <h4>Khóa lại sau khi sử dụng</h4>
              <p>
                Chọn Khóa lại trong mục Quản lý khóa hoặc đăng xuất sau khi hoàn
                tất. Hệ thống cũng bỏ tham chiếu đến khóa sau 15 phút không
                tương tác; trình duyệt không bảo đảm xóa an toàn toàn bộ bộ nhớ.
              </p>
            </li>
          </ol>
          <Link className="btn" to="/app/received">
            Mở các tệp được chia sẻ <ArrowRight size={16} />
          </Link>
        </Panel>
      </div>
      <Panel
        className="mt"
        title="3. Chia sẻ lại, thu hồi và xóa tệp"
        subtitle="Phân biệt quyền truy cập trên máy chủ với khả năng giữ bản sao"
        action={<ShieldCheck size={21} />}
      >
        <div id="chia-se" className="help-columns">
          <div>
            <h4>Chia sẻ lại</h4>
            <p>
              Người có quyền và đúng khóa bí mật có thể mở thẻ Chia sẻ, xác minh
              khóa người nhận mới rồi bọc lại khóa phiên ngay tại thiết bị. Khóa
              AES dạng rõ không được gửi lên máy chủ.
            </p>
          </div>
          <div>
            <h4>Thu hồi quyền tải tiếp</h4>
            <p>
              Chủ sở hữu mở Chi tiết tệp và chọn Thu hồi quyền tải tiếp đối với
              người nhận. API từ chối yêu cầu tải tiếp theo, nhưng không thể thu
              hồi bản sao đã tải trước đó.
            </p>
          </div>
          <div>
            <h4>Xóa bản trên máy chủ</h4>
            <p>
              Chỉ chủ sở hữu được xóa bản mã. Hệ thống yêu cầu xác nhận rõ trong
              hộp thoại; xóa trên máy chủ không xóa các bản sao người nhận đang
              giữ.
            </p>
          </div>
        </div>
      </Panel>
      {import.meta.env.DEV && (
        <Panel
          className="mt"
          title="Thực hành với dữ liệu mẫu"
          subtitle="Chỉ dành cho môi trường phát triển và bảo vệ đồ án"
          action={<Badge tone="purple">DỮ LIỆU TỔNG HỢP</Badge>}
        >
          <p>
            Alice là người gửi, Bob là người nhận, Mallory là người thử truy cập
            không có quyền, quản trị viên xem nhật ký và thực hiện phép đo. Tài
            khoản có dạng <code>alice@securevault.test</code>,{" "}
            <code>bob@securevault.test</code>,{" "}
            <code>mallory@securevault.test</code>,{" "}
            <code>admin@securevault.test</code>.
          </p>
          <details className="help-demo-details">
            <summary>Xem thông tin đăng nhập và khóa mẫu</summary>
            <dl className="details-grid">
              <div>
                <dt>Mật khẩu đăng nhập chung</dt>
                <dd>VaultDemo!2026Strong</dd>
              </div>
              <div>
                <dt>Mật khẩu bảo vệ khóa mẫu</dt>
                <dd>ClientKey!2026Demo</dd>
              </div>
              <div>
                <dt>Khóa bí mật của Bob</dt>
                <dd>client-data/bob/private.encrypted.pem</dd>
              </div>
              <div>
                <dt>Dấu vân tay đối chiếu của Bob</dt>
                <dd>client-data/bob/fingerprint.txt</dd>
              </div>
            </dl>
            <button
              className="btn btn-small"
              onClick={() =>
                navigator.clipboard
                  .writeText("ClientKey!2026Demo")
                  .then(() => notify("Đã sao chép mật khẩu bảo vệ khóa mẫu."))
                  .catch(() =>
                    notify(
                      "Không truy cập được bộ nhớ tạm. Hãy sao chép thủ công.",
                      true,
                    ),
                  )
              }
            >
              <Copy size={14} />
              Sao chép mật khẩu bảo vệ khóa mẫu
            </button>
          </details>
          <SecurityNote>
            Không dùng tài khoản hoặc khóa mẫu cho dữ liệu thật. Tệp khóa và bản
            gốc nằm trong client-data; không đưa thư mục này lên máy chủ lưu trữ
            hoặc vào thư mục phục vụ giao diện.
          </SecurityNote>
        </Panel>
      )}
      <Panel
        className="mt"
        title="4. Thuật ngữ dùng trong hệ thống"
        subtitle="Giải thích ngắn gọn để đọc đúng thông tin bảo mật"
        action={<KeyRound size={21} />}
      >
        <dl id="thuat-ngu" className="glossary">
          {terms.map(([term, description]) => (
            <div key={term}>
              <dt>{term}</dt>
              <dd>{description}</dd>
            </div>
          ))}
        </dl>
      </Panel>
      <Panel
        className="mt"
        title="5. Câu hỏi thường gặp"
        subtitle="Chọn câu hỏi để xem cách xử lý"
        action={<Info size={21} />}
      >
        <div id="cau-hoi" className="help-faq">
          {faqs.map(([question, answer]) => (
            <details key={question}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </Panel>
      <div className="help-next">
        <FlaskConical size={23} />
        <div>
          <h3>Kiểm chứng sau khi nắm quy trình</h3>
          <p>
            Chạy KB1–KB4 để xem bằng chứng thực tế cho từng cơ chế bảo vệ hoặc
            mở Kiến trúc hệ thống để theo dõi luồng ba máy.
          </p>
        </div>
        <Link className="btn" to="/app/lab">
          Mở phòng thử nghiệm <ArrowRight size={16} />
        </Link>
      </div>
    </>
  );
}
