import { resultLabel, sourceLabel, expectedLabel } from "../lib/presentation";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  FlaskConical,
  HardDrive,
  FileWarning,
  UserRoundX,
  KeyRound,
  Play,
  Download,
  Check,
  LoaderCircle,
  ArrowRight,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { api, send, saveJSON } from "../services/api";
import { cryptoScenario } from "../crypto/vault";
import { useVault } from "../contexts/VaultContext";
import {
  PageTitle,
  Panel,
  Badge,
  SecurityNote,
  Empty,
  date,
  ErrorState,
} from "../components/UI";
import type { LabRun } from "../types";
const scenarios = [
  {
    code: "KB1",
    name: "Đọc trộm dữ liệu lưu trữ",
    icon: HardDrive,
    description:
      "Quan sát bản mã và kiểm chứng người giữ đúng khóa có thể khôi phục tệp với SHA-256 trùng bản gốc.",
    before:
      "Tệp gốc trong bộ dữ liệu thử nghiệm riêng có thể đọc được trực tiếp trước khi mã hóa.",
    control: "Mã hóa AES-256-GCM tại máy khách trước khi lưu trữ.",
    after:
      "Dữ liệu lưu là bản mã; khóa hợp lệ khôi phục chính xác nội dung gốc.",
    color: "purple",
  },
  {
    code: "KB2",
    name: "Sửa đổi bản mã hoặc thẻ xác thực",
    icon: FileWarning,
    description:
      "Thay đổi một byte của bản mã và một byte của thẻ xác thực trong hai bản sao thử nghiệm riêng.",
    before: "Kẻ tấn công thay đổi một bản sao dữ liệu đã mã hóa.",
    control: "GCM xác thực toàn bộ bản mã và dữ liệu xác thực bổ sung (AAD).",
    after: "Cả hai bản sao bị sửa đều bị từ chối; không tạo bản rõ đầu ra.",
    color: "cyan",
  },
  {
    code: "KB3",
    name: "Truy cập tệp khi không có quyền",
    icon: UserRoundX,
    description:
      "Một phiên không được cấp quyền gửi yêu cầu tải tệp tới API thật với cơ sở dữ liệu thử nghiệm tách biệt.",
    before:
      "Mallory yêu cầu tải tệp của Alice khi chưa được chia sẻ quyền truy cập.",
    control:
      "Xác thực phiên đăng nhập và kiểm tra quyền trên từng tài nguyên ở máy chủ.",
    after:
      "API trả HTTP 403, không trả bản mã và ghi nhật ký từ chối truy cập.",
    color: "amber",
  },
  {
    code: "KB4",
    name: "Sử dụng sai khóa bí mật RSA",
    icon: KeyRound,
    description:
      "Thử mở bọc khóa phiên thật bằng một khóa bí mật RSA khác, được sinh riêng cho thử nghiệm.",
    before: "Một khóa RSA-3072 không tương ứng được dùng để thử mở bọc OAEP.",
    control: "RSA-OAEP dùng SHA-256 và MGF1-SHA256.",
    after: "Mở bọc thất bại, không khôi phục được khóa AES để giải mã tệp.",
    color: "rose",
  },
];
export default function Lab() {
  const { notify } = useVault(),
    qc = useQueryClient(),
    [code, setCode] = useState("KB1"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [current, setCurrent] = useState<LabRun | null>(null),
    [step, setStep] = useState(0),
    [cleared, setCleared] = useState(false);
  const history = useQuery<{ runs: LabRun[] }>({
    queryKey: ["lab", code],
    queryFn: () => api("/security/scenarios/" + code + "/results"),
  });
  const s = scenarios.find((s) => s.code === code)!,
    Icon = s.icon,
    run = cleared
      ? undefined
      : current?.scenario_code === code
        ? current
        : history.data?.runs[0];
  async function execute() {
    setCleared(false);
    setBusy(true);
    setError("");
    setCurrent(null);
    setStep(1);
    try {
      const result =
        code === "KB3"
          ? await send("/security/scenarios/KB3/run", {})
          : await (async () => {
              const result = await cryptoScenario(code);
              setStep(2);
              return send("/security/scenarios/" + code + "/run", result);
            })();
      setCurrent(result.run);
      setStep(3);
      qc.invalidateQueries({ queryKey: ["lab", code] });
      qc.invalidateQueries({ queryKey: ["overview"] });
      notify(`${code}: ${resultLabel(result.run.status)}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageTitle
        eyebrow="PHÒNG THỬ NGHIỆM BẢO MẬT TƯƠNG TÁC"
        title="Kiểm chứng khả năng bảo vệ."
        description="Bốn kịch bản có kiểm soát, chạy phép thử mật mã thật và lưu bằng chứng kỹ thuật để đối chiếu."
      >
        <Badge tone="purple">
          <FlaskConical size={13} />
          DỮ LIỆU THỬ NGHIỆM RIÊNG
        </Badge>
      </PageTitle>
      <div className="lab-intro">
        <span className="lab-intro-icon">
          <FlaskConical size={30} />
        </span>
        <div>
          <h3>Chủ động kiểm tra từng cơ chế bảo vệ.</h3>
          <p>
            KB1, KB2 và KB4 chạy trong trình duyệt với khóa và dữ liệu tổng hợp
            mới. KB3 kiểm tra API thật bằng cơ sở dữ liệu riêng trên đĩa. Các
            phép thử không sửa tệp trong kho của bạn.
          </p>
        </div>
      </div>
      <div className="lab-layout">
        <div className="scenario-list">
          {scenarios.map((sc) => (
            <button
              disabled={busy}
              key={sc.code}
              className={"scenario-card " + (code === sc.code ? "active" : "")}
              onClick={() => {
                setCode(sc.code);
                setCleared(false);
                setCurrent(null);
                setError("");
                setStep(0);
              }}
            >
              <div>
                <span className={"metric-icon " + sc.color}>
                  <sc.icon size={21} />
                </span>
                <span className="scenario-code">{sc.code}</span>
              </div>
              <h3>{sc.name}</h3>
              <p>{sc.description}</p>
              <span className="scenario-open">
                Xem kịch bản <ArrowRight size={15} />
              </span>
            </button>
          ))}
        </div>
        <Panel
          title={s.code + " — " + s.name}
          subtitle="Kết quả được tính từ phép thử thực tế, không điền sẵn trạng thái đạt"
          action={
            <span className={"metric-icon " + s.color}>
              <Icon size={23} />
            </span>
          }
        >
          <div className="scenario-phases">
            <div>
              <span>01 · TRƯỚC KIỂM SOÁT</span>
              <p>{s.before}</p>
            </div>
            <ArrowRight size={18} />
            <div className="control-phase">
              <span>02 · CƠ CHẾ BẢO VỆ</span>
              <p>{s.control}</p>
            </div>
            <ArrowRight size={18} />
            <div>
              <span>03 · KẾT QUẢ MONG ĐỢI</span>
              <p>{s.after}</p>
            </div>
          </div>
          <div className="lab-execution">
            <div className={"lab-flow " + (busy ? "running" : "")}>
              <div className={step >= 1 ? "done" : ""}>
                <FlaskConical size={21} />
                <span>Tạo dữ liệu riêng</span>
              </div>
              <i />
              <div className={step >= 2 ? "done" : ""}>
                <KeyRound size={21} />
                <span>Thực hiện phép thử</span>
              </div>
              <i />
              <div className={step >= 3 ? "done" : ""}>
                <ShieldCheck size={21} />
                <span>Ghi nhận bằng chứng</span>
              </div>
            </div>
            <button
              className="btn btn-primary"
              disabled={busy}
              onClick={execute}
            >
              {busy ? (
                <LoaderCircle className="spin" size={17} />
              ) : (
                <Play size={17} />
              )}{" "}
              {busy ? "Đang chạy thử nghiệm…" : "Chạy thử nghiệm"}
            </button>
            <button
              className="btn btn-ghost"
              disabled={busy}
              onClick={() => {
                setCurrent(null);
                setStep(0);
                setCleared(true);
                setError("");
                notify(
                  "Đã làm mới khu vực thử nghiệm. Lần chạy tiếp theo sẽ tạo dữ liệu riêng; lịch sử bằng chứng vẫn được giữ lại.",
                );
              }}
            >
              <RotateCcw size={15} />
              Làm mới thử nghiệm
            </button>
          </div>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {run ? (
            <div className="evidence-result">
              <div>
                <span
                  className={
                    "evidence-status " +
                    (run.status === "Pass" ? "pass" : "fail")
                  }
                >
                  {run.status === "Pass" ? (
                    <Check size={19} />
                  ) : (
                    <FileWarning size={19} />
                  )}{" "}
                  {resultLabel(run.status)}
                </span>
                <span>{date(run.executed_at)}</span>
                <button
                  className="btn btn-small"
                  onClick={() =>
                    saveJSON(run, `${code}-evidence-${run.id}.json`)
                  }
                >
                  <Download size={14} />
                  Tải bằng chứng
                </button>
              </div>
              <h4>Bằng chứng kỹ thuật</h4>
              <pre>{JSON.stringify(run.evidence, null, 2)}</pre>
              <small>
                Nguồn: {sourceLabel(run.evidence.source)} · Kết quả từ máy khách
                là thông tin tự báo cáo, không phải chứng thực từ xa.
              </small>
            </div>
          ) : (
            <Empty
              title="Sẵn sàng chạy thử nghiệm"
              text="Bấm Chạy thử nghiệm để tạo kết quả thực tế và bằng chứng tương ứng."
            />
          )}
          {history.isError && (
            <ErrorState error={history.error} retry={history.refetch} />
          )}
        </Panel>
      </div>
      <Panel
        className="mt"
        title="Lịch sử thử nghiệm"
        subtitle="Kết quả đã lưu trong phạm vi tài khoản của bạn"
      >
        <div className="table-scroll">
          <table className="file-table">
            <thead>
              <tr>
                <th>KỊCH BẢN</th>
                <th>KẾT QUẢ MONG ĐỢI</th>
                <th>THỜI ĐIỂM CHẠY</th>
                <th>KẾT QUẢ</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {history.data?.runs.map((r) => (
                <tr key={r.id}>
                  <td>
                    {r.scenario_code} #{r.id}
                  </td>
                  <td>{expectedLabel(r.scenario_code, r.expected_result)}</td>
                  <td>{date(r.executed_at)}</td>
                  <td>
                    <Badge tone={r.status === "Pass" ? "green" : "amber"}>
                      {resultLabel(r.status)}
                    </Badge>
                  </td>
                  <td>
                    <button
                      className="icon-btn"
                      onClick={() => saveJSON(r, `${code}-${r.id}.json`)}
                      aria-label="Tải bằng chứng thử nghiệm"
                    >
                      <Download size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!history.data?.runs.length && (
            <p className="table-empty">Chưa có kết quả đã lưu cho {code}.</p>
          )}
        </div>
      </Panel>
      <SecurityNote>
        Mỗi phép thử kiểm chứng một cơ chế bảo vệ cụ thể, không chứng minh hệ
        thống ngăn được mọi hình thức tấn công. Bộ kiểm thử Python cung cấp cách
        kiểm chứng độc lập và có thể chạy lại cho cùng giao thức.
      </SecurityNote>
    </>
  );
}
