import { actionLabel, typeLabel } from "../lib/presentation";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useReducedMotion } from "framer-motion";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  CloudUpload,
  FolderLock,
  HardDrive,
  Send,
  ShieldAlert,
  ArrowUpRight,
  ArrowRight,
  ShieldCheck,
  LockKeyhole,
  Activity,
  KeyRound,
} from "lucide-react";
import { api } from "../services/api";
import { useVault } from "../contexts/VaultContext";
import {
  Badge,
  Panel,
  Loading,
  ErrorState,
  Empty,
  FileIcon,
  bytes,
  date,
  PageTitle,
  AnimatedNumber,
} from "../components/UI";
import type { Overview as Data } from "../types";
const colors = ["#8a7bff", "#45cbdf", "#eea8bc", "#7b9cf6", "#3bc796"];
export default function Overview() {
  const reducedMotion = useReducedMotion();
  const { user } = useVault(),
    query = useQuery<Data>({
      queryKey: ["overview"],
      queryFn: () => api("/dashboard/overview"),
    });
  if (query.isPending) return <Loading />;
  if (query.isError)
    return <ErrorState error={query.error} retry={query.refetch} />;
  const d = query.data;
  const metrics = [
    [
      "Tệp đã mã hóa",
      String(d.total_files),
      FolderLock,
      "purple",
      "Tệp trong phạm vi bạn có quyền truy cập",
    ],
    [
      "Dung lượng sử dụng",
      bytes(d.storage_bytes),
      HardDrive,
      "cyan",
      "Dung lượng bản mã, gồm thẻ xác thực",
    ],
    [
      "Tệp được chia sẻ",
      String(d.shared_files),
      Send,
      "blue",
      "Tệp có quyền chia sẻ đang hiệu lực",
    ],
    [
      "Sự kiện bảo mật",
      String(d.security_events),
      ShieldAlert,
      "amber",
      "Sự kiện thất bại trong phạm vi nhật ký",
    ],
  ] as const;
  return (
    <>
      <PageTitle
        eyebrow="KHÔNG GIAN LÀM VIỆC ĐƯỢC BẢO VỆ"
        title={`Chào mừng trở lại, ${user?.full_name.split(" ")[0]}.`}
        description="Theo dõi tệp, hoạt động và trạng thái bảo mật từ dữ liệu thực tế của hệ thống."
      >
        <span className="date-chip">
          {new Date().toLocaleDateString("vi-VN", {
            timeZone: "Asia/Ho_Chi_Minh",
            month: "short",
            day: "numeric",
            year: "numeric",
          })}
        </span>
        <Link className="btn btn-primary" to="/app/upload">
          <CloudUpload size={17} />
          Mã hóa và tải lên
        </Link>
      </PageTitle>
      <div className="overview-banner">
        <div>
          <Badge tone="purple">
            <span className="status-dot" /> BẢO VỆ NGAY TẠI MÁY KHÁCH
          </Badge>
          <h2>
            Mã hóa ngay trên thiết bị.
            <br />
            <span>Giữ quyền kiểm soát dữ liệu.</span>
          </h2>
          <p>
            Máy chủ chỉ nhận bản mã. Việc giải mã cần đúng khóa bí mật tương
            ứng.
          </p>
          <Link to="/app/architecture">
            Tìm hiểu kiến trúc bảo mật <ArrowUpRight size={16} />
          </Link>
        </div>
        <div className="banner-visual">
          <div className="banner-ring" />
          <div className="banner-ring second" />
          <div className="banner-shield">
            <ShieldCheck size={72} strokeWidth={1.2} />
          </div>
          <div className="banner-code">
            AES-256-GCM
            <br />
            <span>RSA-3072 · OAEP</span>
          </div>
          <span className="banner-tag">
            <LockKeyhole size={12} /> MÃ HÓA TRƯỚC KHI TRUYỀN
          </span>
        </div>
      </div>
      <div className="metric-grid">
        {metrics.map(([title, value, Icon, tone, caption], i) => (
          <div className="metric-card" key={title}>
            <div>
              <span>{title}</span>
              <span className={"metric-icon " + tone}>
                <Icon size={19} />
              </span>
            </div>
            <strong>
              <AnimatedNumber
                value={
                  [
                    d.total_files,
                    d.storage_bytes,
                    d.shared_files,
                    d.security_events,
                  ][i]
                }
                format={i === 1 ? bytes : undefined}
              />
            </strong>
            <small>
              <span className="metric-dot" />
              {caption}
            </small>
          </div>
        ))}
      </div>
      <div className="dashboard-grid">
        <Panel
          title="Hoạt động mã hóa"
          subtitle="Số tệp tải lên trong 7 ngày gần nhất"
          action={
            <span className="chart-legend">
              <i />
              Tệp đã mã hóa
            </span>
          }
        >
          <div className="chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={d.trends}
                margin={{ top: 20, right: 14, left: -25, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#8a7bff" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#8a7bff" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  stroke="var(--line)"
                  strokeDasharray="3 6"
                  vertical={false}
                />
                <XAxis
                  dataKey="date"
                  tickFormatter={(v) =>
                    new Date(v + "T00:00:00+07:00").toLocaleDateString(
                      "vi-VN",
                      {
                        weekday: "short",
                      },
                    )
                  }
                  tick={{ fill: "#7f8aa3", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  dy={9}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: "#7f8aa3", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    background: "var(--surface)",
                    border: "1px solid var(--line)",
                    borderRadius: 10,
                  }}
                />
                <Area
                  isAnimationActive={!reducedMotion}
                  type="monotone"
                  dataKey="uploads"
                  name="Tệp đã tải lên"
                  stroke="#9585ff"
                  strokeWidth={2.5}
                  fill="url(#area)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="chart-foot">
            <Activity size={14} />
            Dữ liệu lấy từ cơ sở dữ liệu
            <span>{d.total_files} tệp trong kho của bạn</span>
          </div>
        </Panel>
        <Panel
          title="Phân bố loại tệp"
          subtitle="Theo loại MIME của các tệp bạn được truy cập"
        >
          {d.types.length ? (
            <>
              <div className="donut-wrap">
                <ResponsiveContainer width="100%" height={180}>
                  <PieChart>
                    <Pie
                      isAnimationActive={!reducedMotion}
                      data={d.types}
                      innerRadius={59}
                      outerRadius={76}
                      paddingAngle={5}
                      dataKey="value"
                      stroke="none"
                    >
                      {d.types.map((_, i) => (
                        <Cell key={i} fill={colors[i % colors.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        background: "var(--surface)",
                        border: "1px solid var(--line)",
                        borderRadius: 10,
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="donut-center">
                  <strong>{d.total_files}</strong>
                  <small>Tổng số tệp</small>
                </div>
              </div>
              <div className="type-legend">
                {d.types.map((t, i) => (
                  <div key={t.name}>
                    <i style={{ background: colors[i % colors.length] }} />
                    <span>{typeLabel(t.name)}</span>
                    <strong>{t.value}</strong>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <Empty
              title="Chưa có tệp nào"
              text="Biểu đồ sẽ hiển thị sau khi có tệp được tải lên hoặc chia sẻ với bạn."
            />
          )}
        </Panel>
      </div>
      <div className="dashboard-bottom">
        <Panel
          title="Tệp gần đây"
          subtitle="Các tệp đã mã hóa trong phạm vi truy cập của bạn"
          action={
            <Link className="text-link" to="/app/files">
              Xem tất cả <ArrowRight size={14} />
            </Link>
          }
        >
          {d.recent_files.length ? (
            <div className="table-scroll">
              <table className="file-table compact-table">
                <thead>
                  <tr>
                    <th>TÊN TỆP</th>
                    <th>KÍCH THƯỚC</th>
                    <th>TRẠNG THÁI</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {d.recent_files.map((f) => (
                    <tr key={f.id}>
                      <td>
                        <div className="file-name">
                          <FileIcon mime={f.mime_type} />
                          <div>
                            {f.original_filename}
                            <small>{date(f.created_at)}</small>
                          </div>
                        </div>
                      </td>
                      <td>{bytes(f.original_size)}</td>
                      <td>
                        <Badge>
                          <LockKeyhole size={11} />
                          Đã mã hóa
                        </Badge>
                      </td>
                      <td>
                        <Link
                          className="icon-btn"
                          to={"/app/files?file=" + f.id}
                          aria-label={"Mở tệp " + f.original_filename}
                        >
                          <ArrowUpRight size={17} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty />
          )}
        </Panel>
        <Panel
          title="Dòng thời gian hoạt động"
          subtitle="Các sự kiện mới nhất trong tài khoản"
          action={
            <Link
              to="/app/audit"
              className="icon-btn"
              aria-label="Xem toàn bộ hoạt động"
            >
              <ArrowUpRight size={18} />
            </Link>
          }
        >
          <div className="activity-list">
            {d.activity.slice(0, 5).map((l, i) => (
              <div className="activity-item" key={l.id}>
                <span
                  className={
                    "activity-icon " +
                    (l.result === "failure"
                      ? "amber"
                      : i % 2
                        ? "cyan"
                        : "purple")
                  }
                >
                  {l.action.includes("key") ? (
                    <KeyRound size={15} />
                  ) : l.action.includes("file") ? (
                    <FolderLock size={15} />
                  ) : (
                    <ShieldCheck size={15} />
                  )}
                </span>
                <div>
                  <strong>{actionLabel(l.action)}</strong>
                  <small>
                    {l.user} · {date(l.timestamp)}
                  </small>
                </div>
                <span
                  className={
                    "activity-result " +
                    (l.result === "failure" ? "warning" : "")
                  }
                >
                  {l.result === "failure" ? "Bị chặn" : "✓"}
                </span>
              </div>
            ))}
            {!d.activity.length && (
              <Empty
                title="Chưa có hoạt động"
                text="Nhật ký sẽ xuất hiện khi bạn thao tác trong kho tệp."
              />
            )}
          </div>
          <Link className="activity-more" to="/app/audit">
            Mở nhật ký kiểm toán <ArrowRight size={14} />
          </Link>
        </Panel>
      </div>
      <div className="overview-note">
        <ShieldCheck size={16} />
        <span>
          Tệp được mã hóa tại thiết bị. Máy chủ chỉ lưu bản mã, khóa đã bọc,
          khóa công khai và siêu dữ liệu.
        </span>
        <Link to="/app/lab">
          Kiểm chứng trong phòng thử nghiệm <ArrowUpRight size={14} />
        </Link>
      </div>
    </>
  );
}
