import { actionLabel, resultLabel, number } from "../lib/presentation";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Search,
  LayoutGrid,
  List,
  CloudUpload,
  ArrowUpDown,
  Download,
  LockKeyhole,
  Share2,
  Trash2,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  ShieldCheck,
  History,
  Info,
  UserRound,
  X,
} from "lucide-react";
import { api, send, saveJSON, saveBlob } from "../services/api";
import { decryptPackage, unwrapSession, wrapFor } from "../crypto/vault";
import { useVault } from "../contexts/VaultContext";
import {
  PageTitle,
  Panel,
  Badge,
  FileIcon,
  bytes,
  date,
  Empty,
  Loading,
  ErrorState,
  Modal,
  SecurityNote,
} from "../components/UI";
import type {
  VaultFile,
  VaultPackageDownload,
  RecipientUser,
  Log,
} from "../types";
export default function Files({ scope = "mine" }: { scope?: string }) {
  const { user, notify, localKey } = useVault(),
    qc = useQueryClient(),
    [params, setParams] = useSearchParams(),
    [search, setSearch] = useState(params.get("q") || ""),
    [grid, setGrid] = useState(false),
    [filter, setFilter] = useState("all"),
    [sort, setSort] = useState("new"),
    [page, setPage] = useState(1),
    [selected, setSelected] = useState<VaultFile | null>(null),
    [tab, setTab] = useState("details"),
    [busy, setBusy] = useState(false),
    [progress, setProgress] = useState(0),
    [decrypted, setDecrypted] = useState<{ hash: string; time: number } | null>(
      null,
    ),
    [error, setError] = useState(""),
    [recipientUsername, setRecipientUsername] = useState(""),
    [confirmDelete, setConfirmDelete] = useState(false),
    [expectedHash, setExpectedHash] = useState("");
  const effectiveScope = params.get("scope") === "all" ? "all" : scope;
  const query = useQuery<{ files: VaultFile[] }>({
    queryKey: ["files", effectiveScope],
    queryFn: () => api("/files?scope=" + effectiveScope),
  });
  const normalizedRecipientUsername = recipientUsername.trim().toLowerCase();
  const recipientUsernameValid =
    /^[a-z0-9_.-]{3,40}$/.test(normalizedRecipientUsername);
  const [lookupUsername, setLookupUsername] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(
      () => setLookupUsername(normalizedRecipientUsername),
      300,
    );
    return () => window.clearTimeout(timer);
  }, [normalizedRecipientUsername]);
  const recipientLookupReady =
    recipientUsernameValid &&
    normalizedRecipientUsername === lookupUsername;
  const recipientLookup = useQuery<{ recipient: RecipientUser }>({
    queryKey: ["recipient-lookup", lookupUsername],
    queryFn: () =>
      api(
        `/users/${encodeURIComponent(lookupUsername)}/recipient`,
      ),
    enabled: tab === "share" && !!selected && recipientLookupReady,
    retry: false,
  });
  const activity = useQuery<{ logs: Log[] }>({
    queryKey: ["file-activity", selected?.id],
    queryFn: () => api("/files/" + selected!.id + "/activity"),
    enabled: !!selected && tab === "activity",
  });
  const recipient =
    recipientLookupReady && !recipientLookup.isError
      ? recipientLookup.data?.recipient
      : undefined;
  useEffect(() => {
    const f = query.data?.files.find((f) => f.id === params.get("file"));
    if (f) setSelected(f);
  }, [query.data, params]);
  useEffect(() => setSearch(params.get("q") || ""), [params]);
  function open(f: VaultFile) {
    setSelected(f);
    setTab("details");
    setDecrypted(null);
    setProgress(0);
    setError("");
    setConfirmDelete(false);
    setExpectedHash("");
    setRecipientUsername("");
  }
  function close() {
    setSelected(null);
    setParams((p) => {
      p.delete("file");
      return p;
    });
    setError("");
    setDecrypted(null);
  }
  async function action(kind: string) {
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      if (kind === "delete") {
        await api("/files/" + selected.id, { method: "DELETE" });
        notify("Đã xóa bản mã khỏi kho.");
        close();
      } else if (kind === "download") {
        const p = await api<VaultPackageDownload>(
          "/files/" + selected.id + "/download",
        );
        saveJSON(p, selected.original_filename + ".svault");
        notify("Đã tải gói bản mã cho tài khoản hiện tại.");
      } else if (kind === "decrypt") {
        if (!localKey)
          throw new Error(
            "Trước tiên, hãy mở đúng khóa bí mật trong mục Quản lý khóa.",
          );
        setProgress(0);
        setDecrypted(null);
        const p = await api<VaultPackageDownload>(
          "/files/" + selected.id + "/download",
        );
        let result;
        try {
          result = await decryptPackage(p, localKey, setProgress);
          if (
            expectedHash.trim() &&
            expectedHash.trim().toLowerCase() !== result.hash
          )
            throw new Error(
              "SHA-256 không khớp giá trị băm đối chiếu từ kênh tin cậy. Hệ thống không xuất tệp.",
            );
        } catch (e) {
          await send("/files/" + selected.id + "/events", {
            event: "decrypt.failure",
          });
          throw e;
        }
        saveBlob(
          new Blob([result.data.buffer as ArrayBuffer], {
            type: "application/octet-stream",
          }),
          p.original_filename,
        );
        setDecrypted({ hash: result.hash, time: result.time });
        await send("/files/" + selected.id + "/events", {
          event: "decrypt.success",
        });
        notify(
          "Đã xác minh thẻ GCM và giá trị băm. Tệp được khôi phục tại máy khách.",
        );
      } else if (kind === "share") {
        if (!localKey)
          throw new Error("Hãy mở đúng khóa bí mật trước khi chia sẻ.");
        const { recipient: currentRecipient } = await api<{
          recipient: RecipientUser;
        }>(
          `/users/${encodeURIComponent(normalizedRecipientUsername)}/recipient`,
        );
        const p = await api<VaultPackageDownload>(
          "/files/" + selected.id + "/download",
        );
        const raw = await unwrapSession(p, localKey);
        try {
          const grant = await wrapFor(raw, currentRecipient.key);
          await send("/files/" + selected.id + "/share", {
            wrapped_keys: [grant],
          });
        } finally {
          new Uint8Array(raw).fill(0);
        }
        notify("Đã bọc lại khóa phiên tại client và chia sẻ tệp.");
        setTab("details");
        setRecipientUsername("");
      }
      await qc.invalidateQueries();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function revoke(recipient_id: number) {
    if (!selected) return;
    try {
      const r = await send("/files/" + selected.id + "/revoke", {
        recipient_id,
      });
      notify(r.limitation);
      qc.invalidateQueries();
      setSelected({
        ...selected,
        recipients: selected.recipients.map((g) =>
          g.user_id === recipient_id ? { ...g, revoked: true } : g,
        ),
      });
    } catch (e) {
      setError((e as Error).message);
    }
  }
  const files = (query.data?.files || [])
      .filter(
        (f) =>
          f.original_filename.toLowerCase().includes(search.toLowerCase()) &&
          (filter === "all" ||
            (filter === "pdf" && f.mime_type.includes("pdf")) ||
            (filter === "text" && f.mime_type.startsWith("text/")) ||
            (filter === "binary" && f.mime_type.includes("octet"))),
      )
      .sort((a, b) =>
        sort === "name"
          ? a.original_filename.localeCompare(b.original_filename)
          : sort === "size"
            ? b.original_size - a.original_size
            : new Date(b.created_at).getTime() -
              new Date(a.created_at).getTime(),
      ),
    totalPages = Math.max(1, Math.ceil(files.length / 8)),
    shown = files.slice(
      (Math.min(page, totalPages) - 1) * 8,
      Math.min(page, totalPages) * 8,
    );
  return (
    <>
      <PageTitle
        eyebrow="KHÔNG GIAN LƯU TRỮ ĐÃ MÃ HÓA"
        title={
          effectiveScope === "all"
            ? "Tìm kiếm trong kho tệp"
            : scope === "received"
              ? "Được chia sẻ với tôi"
              : scope === "sent"
                ? "Tôi đã chia sẻ"
                : "Tệp của tôi"
        }
        description={
          effectiveScope === "all"
            ? "Tìm trong các tệp bạn sở hữu và các tệp được chia sẻ với bạn. Quyền truy cập vẫn được kiểm tra tại máy chủ."
            : scope === "received"
              ? "Các tệp bạn được cấp quyền nhận. Chỉ khóa bí mật tương ứng với khóa đã bọc mới có thể giải mã."
              : "Mỗi tệp đều được mã hóa trên thiết bị trước khi gửi vào kho lưu trữ."
        }
      >
        <Link className="btn btn-primary" to="/app/upload">
          <CloudUpload size={17} />
          Mã hóa và tải lên
        </Link>
      </PageTitle>
      <div className="files-summary">
        <div>
          <FolderMark />
          <span>{query.data?.files.length || 0} tệp đã mã hóa</span>
        </div>
        <span>
          <ShieldCheck size={15} />
          Được bảo vệ bằng AES-256-GCM
        </span>
        <span>
          {bytes(
            (query.data?.files || []).reduce((n, f) => n + f.encrypted_size, 0),
          )}{" "}
          dung lượng bản mã
        </span>
      </div>
      <Panel
        title="Kho tệp mã hóa"
        subtitle={
          effectiveScope === "all"
            ? "Các tệp thuộc phạm vi truy cập của tài khoản"
            : scope === "received"
              ? "Tệp được cấp quyền cho tài khoản của bạn"
              : "Các tệp đã mã hóa do bạn sở hữu"
        }
        action={
          <Badge tone="purple">
            {scope === "received"
              ? "TỆP ĐƯỢC NHẬN"
              : scope === "sent"
                ? "TỆP ĐÃ CHIA SẺ"
                : "CÁ NHÂN"}
          </Badge>
        }
      >
        <div className="table-toolbar">
          <div className="search-field">
            <Search size={17} />
            <input
              placeholder="Tìm tên tệp…"
              aria-label="Tìm kiếm tệp"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <select
            aria-label="Lọc theo loại tệp"
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">Tất cả loại tệp</option>
            <option value="pdf">Tài liệu PDF</option>
            <option value="text">Văn bản và CSV</option>
            <option value="binary">Tệp nhị phân</option>
          </select>
          <select
            aria-label="Sắp xếp tệp"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="new">Mới nhất trước</option>
            <option value="name">Tên từ A đến Z</option>
            <option value="size">Dung lượng lớn nhất trước</option>
          </select>
          <div className="view-toggle">
            <button
              className={!grid ? "active" : ""}
              onClick={() => setGrid(false)}
              aria-label="Dạng danh sách"
            >
              <List size={17} />
            </button>
            <button
              className={grid ? "active" : ""}
              onClick={() => setGrid(true)}
              aria-label="Dạng thẻ"
            >
              <LayoutGrid size={17} />
            </button>
          </div>
        </div>
        {query.isPending ? (
          <Loading />
        ) : query.isError ? (
          <ErrorState error={query.error} retry={query.refetch} />
        ) : !files.length ? (
          <Empty
            title={
              search || filter !== "all"
                ? "Không tìm thấy tệp phù hợp"
                : "Kho tệp đã sẵn sàng"
            }
            text={
              search
                ? "Thử tìm bằng tên tệp khác hoặc điều chỉnh bộ lọc."
                : "Mã hóa và tải lên tệp đầu tiên hoặc đề nghị người gửi chia sẻ tệp với bạn."
            }
          >
            <Link className="btn" to="/app/upload">
              Mã hóa tệp đầu tiên
            </Link>
          </Empty>
        ) : grid ? (
          <div className="file-card-grid">
            {shown.map((f) => (
              <button className="file-card" key={f.id} onClick={() => open(f)}>
                <div>
                  <FileIcon mime={f.mime_type} />
                  <Badge>
                    <LockKeyhole size={10} />
                    Đã mã hóa
                  </Badge>
                </div>
                <h3>{f.original_filename}</h3>
                <small>
                  {bytes(f.original_size)} · {date(f.created_at)}
                </small>
                <div className="file-card-owner">
                  <UserRound size={14} />
                  {f.owner_name}
                  <ArrowUpDown size={14} />
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="table-scroll">
            <table className="file-table">
              <thead>
                <tr>
                  <th>TÊN TỆP</th>
                  <th>KÍCH THƯỚC GỐC</th>
                  <th>CHỦ SỞ HỮU / NGƯỜI NHẬN</th>
                  <th>THỜI ĐIỂM TẢI LÊN</th>
                  <th>TRẠNG THÁI</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {shown.map((f) => (
                  <tr key={f.id}>
                    <td>
                      <button
                        className="file-name file-name-button"
                        onClick={() => open(f)}
                      >
                        <FileIcon mime={f.mime_type} />
                        <div>
                          {f.original_filename}
                          <small>{f.mime_type}</small>
                        </div>
                      </button>
                    </td>
                    <td>{bytes(f.original_size)}</td>
                    <td>
                      <div className="table-person">
                        <span className="mini-avatar">{f.owner_name[0]}</span>
                        <span>
                          {f.owner_name}
                          <small>
                            {f.recipients
                              .filter(
                                (g) => !g.revoked && g.user_id !== f.owner_id,
                              )
                              .map((g) => g.name.split(" ")[0])
                              .join(", ") || "Cá nhân"}
                          </small>
                        </span>
                      </div>
                    </td>
                    <td>{date(f.created_at)}</td>
                    <td>
                      <Badge>
                        <LockKeyhole size={11} />
                        Đã mã hóa
                      </Badge>
                    </td>
                    <td>
                      <button
                        className="icon-btn"
                        aria-label={"Chi tiết tệp " + f.original_filename}
                        onClick={() => open(f)}
                      >
                        <ChevronRight size={18} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="pagination">
          <span>
            Hiển thị{" "}
            {files.length ? (Math.min(page, totalPages) - 1) * 8 + 1 : 0}–
            {Math.min(page * 8, files.length)} trong {files.length} tệp
          </span>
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
              {Math.min(page, totalPages)} / {totalPages}
            </span>
            <button
              className="icon-btn"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              aria-label="Trang sau"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </Panel>
      <SecurityNote>
        Thu hồi quyền chỉ ngăn các lần tải tiếp theo từ máy chủ. Không thể thu
        hồi bản mã, khóa phiên hoặc bản rõ mà người nhận đã tải trước đó.
      </SecurityNote>
      {selected && (
        <Modal
          wide
          title={selected.original_filename}
          onClose={() => {
            if (!busy) close();
          }}
        >
          <div className="modal-tabs">
            {[
              ["details", "Chi tiết", Info],
              ["decrypt", "Giải mã", LockKeyhole],
              ["share", "Chia sẻ", Share2],
              ["activity", "Hoạt động", History],
            ].map(([id, label, Icon]) => {
              const I = Icon as typeof Info;
              return (
                <button
                  className={tab === id ? "active" : ""}
                  key={String(id)}
                  onClick={() => {
                    setTab(String(id));
                    setError("");
                  }}
                >
                  <I size={15} />
                  {String(label)}
                </button>
              );
            })}
          </div>
          {tab === "details" && (
            <>
              <div className="file-detail-hero">
                <FileIcon mime={selected.mime_type} />
                <div>
                  <h3>{selected.original_filename}</h3>
                  <p>
                    {bytes(selected.original_size)} · {selected.mime_type}
                  </p>
                </div>
                <Badge>Đã mã hóa</Badge>
              </div>
              <dl className="details-grid">
                {[
                  ["Mã định danh tệp", selected.id],
                  ["Chủ sở hữu", selected.owner_name],
                  ["Kích thước gốc", bytes(selected.original_size)],
                  ["Kích thước sau mã hóa", bytes(selected.encrypted_size)],
                  ["Ngày tạo", date(selected.created_at)],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
              <h4>Danh sách người nhận</h4>
              <div className="recipient-list">
                {selected.recipients.map((r, i) => (
                  <div key={i}>
                    <span className="mini-avatar">{r.name[0]}</span>
                    <div>
                      {r.name}
                      <small>
                        Khóa #{r.public_key_id} · {r.fingerprint.slice(0, 16)}…
                      </small>
                    </div>
                    <Badge tone={r.revoked ? "gray" : "green"}>
                      {r.revoked ? "Đã thu hồi" : "Đang hoạt động"}
                    </Badge>
                    {selected.owner_id === user?.id &&
                      r.user_id !== user.id &&
                      !r.revoked && (
                        <button
                          className="btn btn-small"
                          onClick={() => revoke(r.user_id)}
                        >
                          Thu hồi quyền tải tiếp
                        </button>
                      )}
                  </div>
                ))}
              </div>
              <SecurityNote>
                Máy chủ nhìn thấy siêu dữ liệu của tệp. Thu hồi quyền không xóa
                được những bản sao người nhận đã tải về.
              </SecurityNote>
              <div className="modal-actions">
                <button
                  className="btn"
                  onClick={() => action("download")}
                  disabled={busy}
                >
                  <Download size={16} />
                  Tải gói bản mã
                </button>
                {selected.owner_id === user?.id && (
                  <button
                    className="btn btn-danger"
                    onClick={() => setConfirmDelete(true)}
                  >
                    <Trash2 size={16} />
                    Xóa tệp
                  </button>
                )}
              </div>
              {confirmDelete && (
                <div className="delete-confirm">
                  <p>
                    Bạn muốn xóa vĩnh viễn bản mã này khỏi máy chủ? Các bản sao
                    người nhận đã tải vẫn tồn tại.
                  </p>
                  <button
                    className="btn btn-danger"
                    disabled={busy}
                    onClick={() => action("delete")}
                  >
                    Xác nhận xóa bản trên máy chủ
                  </button>
                  <button
                    className="btn btn-ghost"
                    onClick={() => setConfirmDelete(false)}
                  >
                    Hủy
                  </button>
                </div>
              )}
            </>
          )}
          {tab === "decrypt" && (
            <>
              <div className="decrypt-hero">
                <span className="empty-icon">
                  <LockKeyhole size={30} />
                </span>
                <h3>Mở khóa trên thiết bị này</h3>
                <p>
                  Mở bọc khóa RSA-OAEP → xác thực AES-GCM → đối chiếu SHA-256
                </p>
              </div>
              {!localKey ? (
                <SecurityNote>
                  Trước tiên, hãy nhập đúng khóa bí mật đã mã hóa trong mục{" "}
                  <Link to="/app/keys" onClick={close}>
                    Quản lý khóa
                  </Link>{" "}
                  để tiếp tục.
                </SecurityNote>
              ) : (
                <>
                  <div className="fingerprint-box">
                    <strong>Khóa đang được mở</strong>
                    <code className="fingerprint-value">
                      {localKey.fingerprint}
                    </code>
                  </div>
                  <label>
                    SHA-256 gốc từ kênh tin cậy (không bắt buộc)
                    <input
                      value={expectedHash}
                      onChange={(e) => setExpectedHash(e.target.value)}
                      pattern="[a-fA-F0-9]{64}"
                      placeholder="Nhập giá trị băm gốc nhận qua kênh độc lập"
                    />
                  </label>
                  <div className="decrypt-steps">
                    {[
                      "Đã mở bọc khóa phiên",
                      "Đã xác thực thẻ GCM",
                      "Đã đối chiếu giá trị băm",
                    ].map((s, i) => (
                      <span className={progress > i ? "done" : ""} key={s}>
                        {progress > i ? "✓" : i + 1} {s}
                      </span>
                    ))}
                  </div>
                  <button
                    className="btn btn-primary full-width"
                    disabled={
                      busy ||
                      (!!expectedHash && !/^[a-f0-9]{64}$/i.test(expectedHash))
                    }
                    onClick={() => action("decrypt")}
                  >
                    {busy ? (
                      <LoaderCircle className="spin" size={17} />
                    ) : (
                      <Download size={17} />
                    )}
                    Tải xuống và giải mã tại máy
                  </button>
                </>
              )}
              {decrypted && (
                <div className="decrypt-success">
                  <ShieldCheck size={23} />
                  <h3>Đã xác minh toàn vẹn và khôi phục tệp.</h3>
                  <p>Hoàn tất trong {number(decrypted.time, 1)} ms. SHA-256:</p>
                  <code>{decrypted.hash}</code>
                </div>
              )}
              <SecurityNote>
                Chỉ tạo tệp đầu ra sau khi xác thực GCM thành công. Giá trị băm
                trong phần thông tin đã mã hóa kiểm tra tính nhất quán; để xác
                minh nguồn gốc, cần đối chiếu thêm giá trị băm nhận qua kênh độc
                lập.
              </SecurityNote>
            </>
          )}
          {tab === "share" && (
            <>
              <h3>Chia sẻ mà không gửi khóa phiên dạng rõ</h3>
              <p className="muted">
                Máy khách mở bọc khóa AES bằng khóa bí mật của bạn, sau đó bọc
                lại khóa AES cho khóa công khai được máy chủ tra cứu theo username.
              </p>
              <label>
                Username người nhận mới
                <input
                  type="text"
                  aria-label="Username người nhận mới"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="Ví dụ: bob"
                  value={recipientUsername}
                  disabled={busy}
                  onChange={(event) =>
                    setRecipientUsername(event.target.value)
                  }
                />
              </label>
              {!recipientUsernameValid && recipientUsername.trim() && (
                <small className="muted">
                  Username phải gồm 3–40 ký tự: chữ thường, số, dấu chấm, gạch
                  dưới hoặc gạch nối.
                </small>
              )}
              {recipientUsernameValid &&
                (!recipientLookupReady || recipientLookup.isFetching) && (
                  <p role="status" className="muted">
                    Đang tra cứu tài khoản trên máy chủ…
                  </p>
                )}
              {recipientLookupReady && recipientLookup.isError && (
                <p className="form-error" role="alert">
                  {recipientLookup.error.message}
                </p>
              )}
              {recipient && !recipientLookup.isFetching && (
                recipient.id === user?.id ? (
                  <p className="form-error" role="alert">
                    Không thể chia sẻ tệp cho chính tài khoản đang đăng nhập.
                  </p>
                ) : (
                  <p className="recipient-found" role="status">
                    <ShieldCheck size={16} />
                    Tìm thấy {recipient.full_name} (@{recipient.username}) có
                    khóa công khai đang hoạt động.
                  </p>
                )
              )}
              <button
                className="btn btn-primary full-width"
                disabled={
                  busy ||
                  !recipient ||
                  recipient.id === user?.id ||
                  recipientLookup.isFetching ||
                  !recipientLookupReady ||
                  !localKey
                }
                onClick={() => action("share")}
              >
                {busy ? (
                  <LoaderCircle className="spin" size={16} />
                ) : (
                  <Share2 size={16} />
                )}
                Bọc lại khóa và chia sẻ
              </button>
              {!localKey && (
                <p className="muted">
                  Mở đúng khóa bí mật trong Quản lý khóa để bọc lại khóa phiên
                  và chia sẻ tệp.
                </p>
              )}
            </>
          )}
          {tab === "activity" &&
            (activity.isPending ? (
              <Loading />
            ) : activity.isError ? (
              <ErrorState error={activity.error} retry={activity.refetch} />
            ) : (
              <div className="activity-list">
                {activity.data.logs.map((l) => (
                  <div className="activity-item" key={l.id}>
                    <History size={16} />
                    <div>
                      <strong>{actionLabel(l.action)}</strong>
                      <small>
                        {l.user} · {date(l.timestamp)}
                      </small>
                    </div>
                    <Badge tone={l.result === "failure" ? "amber" : "green"}>
                      {resultLabel(l.result)}
                    </Badge>
                  </div>
                ))}
              </div>
            ))}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
        </Modal>
      )}
    </>
  );
}
function FolderMark() {
  return (
    <span className="mini-lock">
      <LockKeyhole size={16} />
    </span>
  );
}
