import { actionLabel, sourceLabel } from "../lib/presentation";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Download,
  Search,
  ScrollText,
  ShieldCheck,
  ShieldAlert,
  Activity,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { api, downloadAPI } from "../services/api";
import { useVault } from "../contexts/VaultContext";
import {
  PageTitle,
  Panel,
  Badge,
  Loading,
  ErrorState,
  Empty,
  Modal,
  date,
} from "../components/UI";
import type { Log, User } from "../types";
export default function Audit() {
  const { notify, user } = useVault(),
    [action, setAction] = useState(""),
    [result, setResult] = useState(""),
    [day, setDay] = useState(""),
    [actor, setActor] = useState(""),
    [search, setSearch] = useState(""),
    [selected, setSelected] = useState<Log | null>(null),
    [page, setPage] = useState(1),
    params = new URLSearchParams({
      ...(action ? { action } : {}),
      ...(result ? { result } : {}),
      ...(day ? { date: day } : {}),
      ...(actor ? { actor_id: actor } : {}),
    });
  const query = useQuery<{ logs: Log[] }>({
    queryKey: ["audit", action, result, day, actor],
    queryFn: () => api("/security/audit-logs?" + params),
  });
  const users = useQuery<{ users: User[] }>({
    queryKey: ["users"],
    queryFn: () => api("/users"),
  });
  const rows = (query.data?.logs || []).filter((l) =>
      (l.action + " " + actionLabel(l.action) + " " + l.user + " " + l.resource)
        .toLowerCase()
        .includes(search.toLowerCase()),
    ),
    pages = Math.max(1, Math.ceil(rows.length / 12));
  async function exp(format: string) {
    try {
      await downloadAPI(
        "/security/audit-logs?" + params + "&format=" + format,
        "securevault-audit." + format,
      );
    } catch (e) {
      notify((e as Error).message, true);
    }
  }
  return (
    <>
      <PageTitle
        eyebrow="THEO DÕI HOẠT ĐỘNG, BẢO VỆ NỘI DUNG"
        title="Nhật ký kiểm toán"
        description={
          user?.role === "admin"
            ? "Theo dõi nhật ký toàn hệ thống. Vai trò quản trị viên không tự có quyền truy cập hoặc giải mã nội dung tệp."
            : "Theo dõi đăng nhập, truy cập tệp, chia sẻ và các sự kiện bảo mật do máy khách báo cáo trong phạm vi tài khoản của bạn."
        }
      >
        <button className="btn" onClick={() => exp("json")}>
          <Download size={16} />
          JSON
        </button>
        <button className="btn btn-primary" onClick={() => exp("csv")}>
          <Download size={16} />
          Xuất CSV
        </button>
      </PageTitle>
      <div className="metric-grid audit-metrics">
        {[
          ["Sự kiện đã ghi nhận", rows.length, Activity, "purple"],
          [
            "Thao tác thành công",
            rows.filter((l) => l.result === "success").length,
            ShieldCheck,
            "cyan",
          ],
          [
            "Thất bại hoặc bị chặn",
            rows.filter((l) => l.result === "failure").length,
            ShieldAlert,
            "amber",
          ],
        ].map(([title, n, Icon, tone]) => {
          const I = Icon as typeof Activity;
          return (
            <div className="metric-card" key={String(title)}>
              <div>
                <span>{String(title)}</span>
                <span className={"metric-icon " + tone}>
                  <I size={20} />
                </span>
              </div>
              <strong>{String(n)}</strong>
              <small>Theo bộ lọc hiện tại · tối đa 2.000 sự kiện</small>
            </div>
          );
        })}
      </div>
      <Panel
        title="Nhật ký sự kiện bảo mật"
        subtitle="Phân biệt sự kiện phía máy chủ và sự kiện do máy khách báo cáo"
        action={
          <Badge tone="purple">
            <ScrollText size={12} />
            {user?.role === "admin" ? "PHẠM VI QUẢN TRỊ" : "PHẠM VI CÁ NHÂN"}
          </Badge>
        }
      >
        <div className="table-toolbar audit-toolbar">
          <div className="search-field">
            <Search size={16} />
            <input
              placeholder="Tìm kiếm sự kiện…"
              aria-label="Tìm trong nhật ký kiểm toán"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <input
            type="date"
            aria-label="Lọc theo ngày"
            value={day}
            onChange={(e) => {
              setDay(e.target.value);
              setPage(1);
            }}
          />
          <select
            aria-label="Lọc theo thao tác"
            value={action}
            onChange={(e) => {
              setAction(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Tất cả thao tác</option>
            {[
              "auth.login",
              "auth.logout",
              "file.upload",
              "file.download",
              "file.access_denied",
              "file.share",
              "file.revoke",
              "file.delete",
              "key.register",
              "key.rotate",
              "decrypt.success",
              "decrypt.failure",
              "lab.KB1",
              "lab.KB2",
              "lab.KB3",
              "lab.KB4",
              "benchmark.import",
            ].map((a) => (
              <option key={a} value={a}>
                {actionLabel(a)}
              </option>
            ))}
          </select>
          <select
            aria-label="Lọc theo kết quả"
            value={result}
            onChange={(e) => {
              setResult(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Tất cả kết quả</option>
            <option value="success">Thành công</option>
            <option value="failure">Thất bại</option>
          </select>
          <select
            aria-label="Lọc theo người thực hiện"
            value={actor}
            onChange={(e) => {
              setActor(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Tất cả người dùng trong phạm vi</option>
            {users.data?.users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.full_name}
              </option>
            ))}
          </select>
        </div>
        {query.isPending ? (
          <Loading />
        ) : query.isError ? (
          <ErrorState error={query.error} retry={query.refetch} />
        ) : rows.length ? (
          <div className="table-scroll">
            <table className="file-table audit-table">
              <thead>
                <tr>
                  <th>THỜI ĐIỂM</th>
                  <th>NGƯỜI THỰC HIỆN</th>
                  <th>THAO TÁC</th>
                  <th>TÀI NGUYÊN</th>
                  <th>ĐỊA CHỈ IP</th>
                  <th>KẾT QUẢ</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows
                  .slice(
                    (Math.min(page, pages) - 1) * 12,
                    Math.min(page, pages) * 12,
                  )
                  .map((l) => (
                    <tr key={l.id}>
                      <td>{date(l.timestamp)}</td>
                      <td>{l.user}</td>
                      <td>
                        <span title={l.action}>{actionLabel(l.action)}</span>
                        {!!l.details.source && (
                          <small className="muted block">
                            {sourceLabel(l.details.source)}
                          </small>
                        )}
                      </td>
                      <td>
                        <code>{l.resource?.slice(0, 8) || "Hệ thống"}</code>
                      </td>
                      <td className="mono">{l.ip}</td>
                      <td>
                        <Badge
                          tone={l.result === "failure" ? "amber" : "green"}
                        >
                          {l.result === "failure"
                            ? "Bị chặn / thất bại"
                            : "Thành công"}
                        </Badge>
                      </td>
                      <td>
                        <button
                          className="text-link"
                          onClick={() => setSelected(l)}
                        >
                          Chi tiết
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title="Không có sự kiện phù hợp"
            text="Thay đổi bộ lọc hoặc thực hiện một thao tác trong kho tệp để xem nhật ký tương ứng."
          />
        )}
        <div className="pagination">
          <span>{rows.length} sự kiện phù hợp</span>
          <div>
            <button
              className="icon-btn"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              aria-label="Trang trước"
            >
              <ChevronLeft size={16} />
            </button>
            <span>
              {Math.min(page, pages)} / {pages}
            </span>
            <button
              className="icon-btn"
              disabled={page >= pages}
              onClick={() => setPage((p) => p + 1)}
              aria-label="Trang sau"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </Panel>
      <Panel
        className="mt"
        title="Thống kê hoạt động bảo mật"
        subtitle="Số liệu lấy từ nhật ký trong phạm vi bộ lọc hiện tại; sự kiện do máy khách báo cáo được ghi rõ nguồn"
      >
        <div className="security-analytics-grid">
          {[
            [
              "Lượt truy cập bị từ chối",
              rows.filter((l) => l.action === "file.access_denied").length,
            ],
            [
              "Giải mã thành công · máy khách báo cáo",
              rows.filter((l) => l.action === "decrypt.success").length,
            ],
            [
              "Thao tác chia sẻ tệp",
              rows.filter((l) => l.action === "file.share").length,
            ],
            [
              "Lỗi toàn vẹn / giải mã · máy khách báo cáo",
              rows.filter((l) =>
                ["decrypt.failure", "integrity.failure"].includes(l.action),
              ).length,
            ],
            [
              "Sự kiện xác thực",
              rows.filter((l) => l.action.startsWith("auth.")).length,
            ],
            [
              "Lượt chạy thử nghiệm bảo mật",
              rows.filter((l) => l.action.startsWith("lab.")).length,
            ],
          ].map(([label, count]) => (
            <div key={String(label)}>
              <span>{label}</span>
              <strong>{count}</strong>
            </div>
          ))}
        </div>
      </Panel>
      {selected && (
        <Modal
          title={"Sự kiện kiểm toán #" + selected.id}
          onClose={() => setSelected(null)}
        >
          <pre className="evidence-pre">
            {JSON.stringify(selected, null, 2)}
          </pre>
        </Modal>
      )}
    </>
  );
}
