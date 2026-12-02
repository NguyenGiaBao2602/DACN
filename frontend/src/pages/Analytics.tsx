import { number, runtimeLabel } from "../lib/presentation";
import { useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import {
  Play,
  Download,
  Timer,
  Zap,
  Layers,
  LoaderCircle,
  Info,
} from "lucide-react";
import { api, send, downloadAPI } from "../services/api";
import { benchmarkBrowser } from "../crypto/vault";
import { useVault } from "../contexts/VaultContext";
import {
  PageTitle,
  Panel,
  Badge,
  Empty,
  Loading,
  ErrorState,
  SecurityNote,
  bytes,
} from "../components/UI";
import type { Benchmark } from "../types";
const median = (a: number[]) => {
  const s = [...a].sort((a, b) => a - b);
  return s.length
    ? s.length % 2
      ? s[Math.floor(s.length / 2)]
      : (s[s.length / 2 - 1] + s[s.length / 2]) / 2
    : 0;
};
export default function Analytics() {
  const reducedMotion = useReducedMotion();
  const { user, notify } = useVault(),
    qc = useQueryClient(),
    query = useQuery<{ runs: Benchmark[] }>({
      queryKey: ["benchmarks"],
      queryFn: () => api("/benchmarks"),
    }),
    [busy, setBusy] = useState(false),
    [done, setDone] = useState(0),
    [error, setError] = useState(""),
    [environment, setEnvironment] = useState("Python cryptography"),
    [type, setType] = useState("bin"),
    abort = useRef<AbortController | null>(null);
  const all = query.data?.runs || [],
    environments = [
      ...new Set(all.map((r) => String(r.environment_info.runtime))),
    ],
    rows = all.filter(
      (r) =>
        String(r.environment_info.runtime) === environment &&
        r.file_type === type,
    );
  const chart = [1, 10, 50].map((size) => {
    const group = rows.filter((r) => r.file_size === size * 1048576);
    return {
      size: size + " MiB",
      encryption: median(group.map((r) => r.encryption_time_ms)),
      decryption: median(group.map((r) => r.decryption_time_ms)),
      throughput: median(group.map((r) => r.throughput_mbps)),
      min: group.length
        ? Math.min(...group.map((r) => r.encryption_time_ms))
        : 0,
      max: group.length
        ? Math.max(...group.map((r) => r.encryption_time_ms))
        : 0,
      n: group.length,
    };
  });
  async function run() {
    setBusy(true);
    setError("");
    setDone(0);
    abort.current = new AbortController();
    try {
      const runs = await benchmarkBrowser(
        (n) => setDone(n),
        abort.current.signal,
      );
      await send("/benchmarks/run", { runs });
      setEnvironment("WebCrypto");
      qc.invalidateQueries({ queryKey: ["benchmarks"] });
      notify("Đã đo và lưu 45 phép thử Web Crypto thật.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageTitle
        eyebrow="SỐ LIỆU TỪ PHÉP ĐO THỰC TẾ"
        title="Phân tích hiệu năng"
        description="Đo thực tế với dữ liệu 1 / 10 / 50 MiB. Mỗi loại dữ liệu và kích thước được thử ít nhất 5 lần."
      >
        <button
          className="btn"
          onClick={() =>
            downloadAPI(
              "/benchmarks/export",
              "securevault-benchmarks.csv",
            ).catch((e) => notify(e.message, true))
          }
        >
          <Download size={16} />
          Xuất CSV
        </button>
        {user?.role === "admin" && (
          <button className="btn btn-primary" onClick={run} disabled={busy}>
            {busy ? (
              <LoaderCircle size={17} className="spin" />
            ) : (
              <Play size={17} />
            )}
            Đo hiệu năng trên trình duyệt
          </button>
        )}
      </PageTitle>
      <div className="benchmark-notice">
        <Info size={20} />
        <div>
          <strong>So sánh trong cùng điều kiện đo.</strong>
          <p>
            Kết quả Python và trình duyệt được tách theo môi trường thực thi. Dữ
            liệu TXT và dữ liệu có phần đầu PDF dùng để đo xử lý byte, không đo
            khả năng hiển thị tài liệu. Thời gian đo không bao gồm truyền mạng,
            sinh cặp khóa RSA và đọc/ghi đĩa.
          </p>
        </div>
      </div>
      {busy && (
        <Panel
          className="mt"
          title="Đang đo hiệu năng trên thiết bị này"
          subtitle={`Đã hoàn tất ${done}/45 lượt đo. Chỉ lưu kết quả khi toàn bộ đợt đo hoàn thành.`}
        >
          <progress value={done} max={45} />
          <button className="btn mt" onClick={() => abort.current?.abort()}>
            Hủy phép đo
          </button>
        </Panel>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="analytics-filters">
        <label>
          Môi trường đo
          <select
            value={environment}
            onChange={(e) => setEnvironment(e.target.value)}
          >
            {[
              ...new Set(["Python cryptography", "WebCrypto", ...environments]),
            ].map((e) => (
              <option key={e} value={e}>
                {runtimeLabel(e)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Loại dữ liệu thử nghiệm
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="bin">Nhị phân ngẫu nhiên an toàn (CSPRNG)</option>
            <option value="txt">Văn bản TXT tổng hợp</option>
            <option value="pdf">Dữ liệu tổng hợp có phần đầu PDF</option>
          </select>
        </label>
        <Badge tone="purple">{rows.length} PHÉP ĐO THỰC TẾ</Badge>
      </div>
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <ErrorState error={query.error} retry={query.refetch} />
      ) : !rows.length ? (
        <Panel title="Môi trường này chưa có kết quả đo">
          <Empty
            title="Chạy phép đo trước khi so sánh"
            text={
              user?.role === "admin"
                ? "Chạy phép đo trên trình duyệt tại đây hoặc dùng tools/benchmark.py để thực nghiệm Python độc lập."
                : "Đăng nhập tài khoản quản trị viên để đo trên trình duyệt hoặc chạy tools/benchmark.py trên máy cục bộ."
            }
          />
        </Panel>
      ) : (
        <>
          <div className="metric-grid audit-metrics">
            {[
              [
                "Trung vị thời gian mã hóa",
                number(median(rows.map((r) => r.encryption_time_ms)), 2) +
                  " ms",
                Timer,
                "purple",
              ],
              [
                "Trung vị thông lượng",
                number(median(rows.map((r) => r.throughput_mbps)), 1) +
                  " MiB/s",
                Zap,
                "cyan",
              ],
              ["Dung lượng thẻ xác thực", "16 byte / bản mã", Layers, "blue"],
            ].map(([title, value, Icon, tone]) => {
              const I = Icon as typeof Timer;
              return (
                <div className="metric-card" key={String(title)}>
                  <div>
                    <span>{String(title)}</span>
                    <span className={"metric-icon " + tone}>
                      <I size={20} />
                    </span>
                  </div>
                  <strong>{String(value)}</strong>
                  <small>
                    {String(title).includes("overhead")
                      ? "Chỉ tính thẻ GCM; toàn bộ gói mã hóa còn có dữ liệu phụ khác"
                      : runtimeLabel(environment) +
                        " · tổng hợp các kích thước của loại dữ liệu đã chọn"}
                  </small>
                </div>
              );
            })}
          </div>
          <div className="dashboard-grid">
            <Panel
              title="Thời gian xử lý theo kích thước"
              subtitle="Trung vị (ms) · theo môi trường và loại dữ liệu đã chọn"
            >
              <div className="chart-box">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chart}>
                    <CartesianGrid
                      stroke="var(--line)"
                      strokeDasharray="3 5"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="size"
                      tick={{ fill: "#8490a8", fontSize: 12 }}
                    />
                    <YAxis tick={{ fill: "#8490a8", fontSize: 12 }} />
                    <Tooltip
                      contentStyle={{
                        background: "var(--surface)",
                        border: "1px solid var(--line)",
                        borderRadius: 10,
                      }}
                    />
                    <Legend />
                    <Bar
                      isAnimationActive={!reducedMotion}
                      dataKey="encryption"
                      name="Mã hóa AES"
                      fill="#8b7bf7"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      isAnimationActive={!reducedMotion}
                      dataKey="decryption"
                      name={
                        environment === "WebCrypto"
                          ? "Giải mã AES và nạp khóa"
                          : "Giải mã AES"
                      }
                      fill="#4fcbda"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>
            <Panel title="Thông lượng mã hóa" subtitle="Trung vị MiB / giây">
              <div className="chart-box">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chart}>
                    <CartesianGrid
                      stroke="var(--line)"
                      strokeDasharray="3 5"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="size"
                      tick={{ fill: "#8490a8", fontSize: 11 }}
                    />
                    <YAxis tick={{ fill: "#8490a8", fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        background: "var(--surface)",
                        border: "1px solid var(--line)",
                        borderRadius: 10,
                      }}
                    />
                    <Line
                      isAnimationActive={!reducedMotion}
                      type="monotone"
                      dataKey="throughput"
                      name="Thông lượng (MiB/s)"
                      stroke="#4fcbda"
                      strokeWidth={2.5}
                      dot={{ fill: "#4fcbda", r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          </div>
          <Panel
            className="mt"
            title="Thống kê theo kích thước"
            subtitle="Thống kê thời gian mã hóa, đơn vị mili giây (ms)"
          >
            <div className="table-scroll">
              <table className="file-table">
                <thead>
                  <tr>
                    <th>KÍCH THƯỚC TỆP</th>
                    <th>SỐ LƯỢT</th>
                    <th>NHỎ NHẤT</th>
                    <th>TRUNG VỊ</th>
                    <th>LỚN NHẤT</th>
                    <th>TRUNG BÌNH</th>
                    <th>ĐỘ LỆCH CHUẨN</th>
                  </tr>
                </thead>
                <tbody>
                  {chart.map((c) => {
                    const values = rows
                        .filter(
                          (r) =>
                            bytes(r.file_size) ===
                            bytes(parseInt(c.size) * 1048576),
                        )
                        .map((r) => r.encryption_time_ms),
                      mean =
                        values.reduce((a, b) => a + b, 0) /
                        (values.length || 1),
                      sd = Math.sqrt(
                        values.reduce((a, v) => a + (v - mean) ** 2, 0) /
                          (values.length || 1),
                      );
                    return (
                      <tr key={c.size}>
                        <td>{c.size}</td>
                        <td>{c.n}</td>
                        <td>{number(c.min, 2)}</td>
                        <td>{number(c.encryption, 2)}</td>
                        <td>{number(c.max, 2)}</td>
                        <td>{number(mean, 2)}</td>
                        <td>{number(sd, 2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>
          <Panel
            className="mt"
            title="Kết quả chi tiết"
            subtitle="Hiển thị 30 lượt gần nhất của nhóm đã chọn; tệp CSV chứa toàn bộ kết quả"
          >
            <div className="table-scroll">
              <table className="file-table">
                <thead>
                  <tr>
                    <th>LƯỢT ĐO</th>
                    <th>KÍCH THƯỚC</th>
                    <th>MÃ HÓA AES</th>
                    <th>GIẢI MÃ AES</th>
                    <th>BỌC KHÓA RSA</th>
                    <th>MỞ BỌC KHÓA RSA</th>
                    <th>TỔNG THỜI GIAN</th>
                    <th>MiB/s</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 30).map((r, i) => (
                    <tr key={r.id || i}>
                      <td>#{r.run_number}</td>
                      <td>{bytes(r.file_size)}</td>
                      {[
                        r.encryption_time_ms,
                        r.decryption_time_ms,
                        r.wrapping_time_ms,
                        r.unwrapping_time_ms,
                        r.total_time_ms,
                        r.throughput_mbps,
                      ].map((v, j) => (
                        <td key={j}>{number(v, 2)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <details className="environment-details">
              <summary>Môi trường đo</summary>
              <pre>{JSON.stringify(rows[0].environment_info, null, 2)}</pre>
            </details>
          </Panel>
        </>
      )}
      <SecurityNote>
        Kết quả trình duyệt do máy khách đo và gửi lên. Kết quả Python được tạo
        bằng công cụ dòng lệnh độc lập. Đây là thực nghiệm cục bộ, không phải
        cam kết về hiệu năng khi triển khai thực tế.
      </SecurityNote>
    </>
  );
}
