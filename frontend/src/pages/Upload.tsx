import { number } from "../lib/presentation";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CloudUpload,
  FileKey2,
  LockKeyhole,
  KeyRound,
  ArrowRight,
  Check,
  LoaderCircle,
  X,
  ShieldCheck,
  ArrowUpRight,
} from "lucide-react";
import { api, uploadPackage } from "../services/api";
import { encryptFile, unb64 } from "../crypto/vault";
import { useVault } from "../contexts/VaultContext";
import {
  PageTitle,
  Panel,
  FileIcon,
  bytes,
  SecurityNote,
  Badge,
} from "../components/UI";
import type { PublicKey, RecipientUser, VaultPackage } from "../types";
export default function Upload() {
  const { user, localKey, notify } = useVault(),
    qc = useQueryClient(),
    input = useRef<HTMLInputElement>(null),
    abort = useRef<AbortController | null>(null),
    [file, setFile] = useState<File | null>(null),
    [recipientUsername, setRecipientUsername] = useState(""),
    [drag, setDrag] = useState(false),
    [stage, setStage] = useState(0),
    [uploadPercent, setUploadPercent] = useState(0),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [result, setResult] = useState<{
      package: VaultPackage;
      uploadMs: number;
    } | null>(null);
  const username = recipientUsername.trim().toLowerCase();
  const usernameValid = /^[a-z0-9_.-]{3,40}$/.test(username);
  const [lookupUsername, setLookupUsername] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setLookupUsername(username), 300);
    return () => window.clearTimeout(timer);
  }, [username]);
  const lookupReady = usernameValid && lookupUsername === username;
  const recipientLookup = useQuery<{ recipient: RecipientUser }>({
    queryKey: ["recipient-lookup", lookupUsername],
    queryFn: () =>
      api(`/users/${encodeURIComponent(lookupUsername)}/recipient`),
    enabled: lookupReady,
    retry: false,
  });
  const recipient =
    lookupReady && !recipientLookup.isError
      ? recipientLookup.data?.recipient
      : undefined;
  const ownKeys = useQuery<{ keys: PublicKey[] }>({
    queryKey: ["keys", "me"],
    queryFn: () => api("/keys/me"),
    enabled: !!user,
  });
  const own = ownKeys.data?.keys.find((key) => key.status === "active");
  const keepCopy =
    !!own && !!localKey && own.fingerprint_sha256 === localKey.fingerprint;
  function select(f?: File) {
    if (!f) return;
    if (f.size > 50 * 1024 * 1024) {
      setError("Tệp vượt giới hạn 50 MiB.");
      return;
    }
    setFile(f);
    setError("");
    setResult(null);
    setStage(0);
  }
  async function submit() {
    if (!file || !recipient?.key || recipientLookup.isFetching) return;
    setBusy(true);
    setError("");
    setResult(null);
    setStage(0);
    abort.current = new AbortController();
    try {
      const { recipient: currentRecipient } = await api<{
        recipient: RecipientUser;
      }>(`/users/${encodeURIComponent(username)}/recipient`);
      const keys = [currentRecipient.key];
      if (keepCopy && own && own.id !== currentRecipient.key.id) keys.push(own);
      const p = await encryptFile(file, keys, setStage, abort.current.signal);
      if (abort.current.signal.aborted) throw new Error("Đã hủy.");
      const { ciphertext, ...metadata } = p,
        form = new FormData();
      form.append("metadata", JSON.stringify(metadata));
      form.append(
        "ciphertext",
        new Blob([unb64(ciphertext).buffer as ArrayBuffer], {
          type: "application/octet-stream",
        }),
        "ciphertext.bin",
      );
      const start = performance.now();
      setStage(3);
      await uploadPackage(
        form,
        (n) => {
          setUploadPercent(n);
          if (n === 100) setStage(4);
        },
        abort.current.signal,
      );
      const uploadMs = performance.now() - start;
      setStage(5);
      setResult({ package: p, uploadMs });
      notify("Tệp đã được mã hóa và lưu thành công.");
      await qc.invalidateQueries();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const steps = [
    ["Đọc tệp và tính giá trị băm", FileKey2],
    ["Mã hóa AES", LockKeyhole],
    ["Bọc khóa phiên bằng RSA", KeyRound],
    ["Truyền bản mã", CloudUpload],
    ["Lưu trữ bản mã", ShieldCheck],
  ] as const;
  return (
    <>
      <PageTitle
        eyebrow="MÃ HÓA TRƯỚC KHI TRUYỀN TẢI"
        title="Mã hóa và tải lên"
        description="Nội dung tệp được mã hóa ngay tại thiết bị. Máy chủ chỉ nhận bản mã và thông tin cần thiết để quản lý, chia sẻ."
      />
      <div className="upload-layout">
        <div>
          <Panel
            title="Chọn tệp cần bảo vệ"
            subtitle="Mỗi tệp được sinh một khóa mã hóa mới"
          >
            <div
              className={"drop-zone " + (drag ? "dragging" : "")}
              onDragOver={(e) => {
                e.preventDefault();
                if (!busy) setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);
                if (!busy) select(e.dataTransfer.files[0]);
              }}
            >
              <input
                ref={input}
                type="file"
                aria-label="Chọn tệp để mã hóa"
                disabled={busy}
                onChange={(e) => select(e.target.files?.[0])}
              />
              <span className="upload-cloud">
                <CloudUpload size={34} />
              </span>
              <h3>Kéo tệp vào vùng mã hóa</h3>
              <p>Kéo và thả hoặc chọn một tệp từ thiết bị của bạn</p>
              <button
                className="btn"
                disabled={busy}
                onClick={() => input.current?.click()}
              >
                Chọn tệp từ thiết bị <ArrowUpRight size={15} />
              </button>
              <small>Hỗ trợ mọi loại tệp · Tối đa 50 MiB mỗi tệp</small>
            </div>
            {file && (
              <div className="selected-file">
                <FileIcon mime={file.type} />
                <div>
                  <strong>{file.name}</strong>
                  <small>
                    {bytes(file.size)} · {file.type || "Tệp nhị phân"}
                  </small>
                </div>
                <Badge tone="purple">Sẵn sàng mã hóa</Badge>
                <button
                  className="icon-btn"
                  disabled={busy}
                  onClick={() => setFile(null)}
                  aria-label="Bỏ chọn tệp"
                >
                  <X size={17} />
                </button>
              </div>
            )}
          </Panel>
          <Panel
            className="mt"
            title="Chọn người nhận"
            subtitle="Backend tra cứu username và khóa công khai đang hoạt động"
          >
            <label>
              Username người nhận
              <input
                type="text"
                value={recipientUsername}
                autoComplete="off"
                spellCheck={false}
                placeholder="Ví dụ: bob"
                disabled={busy}
                onChange={(event) => setRecipientUsername(event.target.value)}
              />
            </label>
            {!usernameValid && recipientUsername.trim() && (
              <small className="muted">
                Username phải gồm 3–40 ký tự: chữ thường, số, dấu chấm, gạch
                dưới hoặc gạch nối.
              </small>
            )}
            {            usernameValid &&
            (!lookupReady || recipientLookup.isFetching) && (
              <p role="status" className="muted">
                Đang tra cứu tài khoản trên máy chủ…
              </p>
            )}
            {lookupReady && recipientLookup.isError && (
              <p className="form-error" role="alert">
                {recipientLookup.error.message}
              </p>
            )}
            {recipient && !recipientLookup.isFetching && (
              <div className="recipient-found" role="status">
                <ShieldCheck size={16} />
                Tìm thấy {recipient.full_name} (@{recipient.username}) có khóa
                công khai đang hoạt động.
              </div>
            )}
            <SecurityNote>
              {keepCopy ? (
                "Khóa đang mở của bạn khớp khóa công khai hiện hành. Hệ thống sẽ bọc thêm một bản khóa phiên cho bạn để bạn cũng có thể giải mã tệp này."
              ) : (
                <>
                  Máy chủ đối chiếu username với khóa đang hoạt động. Cách này
                  tin cậy máy chủ phân phối đúng khóa; không xác minh khóa qua
                  kênh độc lập. Mở khóa bí mật của bạn tại{" "}
                  <Link to="/app/keys">Quản lý khóa</Link> nếu muốn giữ quyền tự
                  giải mã. Người nhận giải mã bằng khóa bí mật của họ.
                </>
              )}
            </SecurityNote>
          </Panel>
        </div>
        <div>
          <Panel
            title="Các giai đoạn bảo vệ tệp"
            subtitle="Trạng thái cập nhật theo công việc thực tế đã hoàn tất"
          >
            <div className="pipeline">
              {steps.map(([label, Icon], i) => (
                <div
                  className={
                    "pipeline-step " +
                    (stage >= i + 1
                      ? "done"
                      : busy && stage === i
                        ? "current"
                        : "")
                  }
                  key={label}
                >
                  <span>
                    {stage >= i + 1 ? (
                      <Check size={16} />
                    ) : busy && stage === i ? (
                      <LoaderCircle size={17} className="spin" />
                    ) : (
                      <Icon size={17} />
                    )}
                  </span>
                  <div>
                    <strong>{label}</strong>
                    <small>
                      {i === 0
                        ? "SHA-256 gốc được đặt trong phần thông tin mã hóa"
                        : i === 1
                          ? "AES-256 · nonce 96 bit · thẻ xác thực 128 bit"
                          : i === 2
                            ? "RSA-3072 · OAEP / SHA-256"
                            : i === 3
                              ? stage >= 3
                                ? `Đã truyền ${uploadPercent}% dữ liệu yêu cầu`
                                : "Chỉ gửi bản mã trong phiên đã được xác thực"
                              : "Chờ máy chủ xác nhận đã lưu thành công"}
                    </small>
                  </div>
                </div>
              ))}
            </div>
            {(stage === 3 || stage === 4) && (
              <progress
                value={uploadPercent}
                max={100}
                aria-label="Tiến độ truyền bản mã"
              />
            )}
            <div className="upload-protocol">
              <span>CHUẨN MÃ HÓA</span>
              <strong>AES-256-GCM</strong>
              <span>THUẬT TOÁN BỌC KHÓA</span>
              <strong>RSA-OAEP / SHA-256</strong>
            </div>
            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}
            <button
              className="btn btn-primary full-width"
              onClick={submit}
              disabled={
                busy ||
                !file ||
                !recipient?.key ||
                recipientLookup.isFetching ||
                !lookupReady
              }
            >
              {busy ? (
                <LoaderCircle size={17} className="spin" />
              ) : (
                <LockKeyhole size={17} />
              )}{" "}
              {busy ? "Đang bảo vệ tệp…" : "Mã hóa và tải lên"}
              {!busy && <ArrowRight size={16} />}
            </button>
            {busy && (
              <button
                className="btn btn-ghost full-width"
                onClick={() => abort.current?.abort()}
              >
                Hủy thao tác
              </button>
            )}
            <p className="upload-help">
              Nhập username hợp lệ; máy chủ sẽ tra cứu khóa đang hoạt động trước khi mã hóa.
            </p>
          </Panel>
          <div className="privacy-card">
            <ShieldCheck size={26} />
            <h3>Bạn kiểm soát tệp của mình.</h3>
            <p>
              Máy chủ không nhận nội dung gốc hoặc khóa bí mật. Tên, kích thước,
              danh tính người nhận và thời gian vẫn hiển thị dưới dạng siêu dữ
              liệu.
            </p>
            <Link to="/app/architecture">
              Tìm hiểu mô hình tin cậy <ArrowUpRight size={14} />
            </Link>
          </div>
        </div>
      </div>
      {result && (
        <Panel
          className="mt success-panel"
          title="Đã mã hóa và lưu trữ thành công."
          subtitle="Máy chủ đã xác nhận lưu bản mã của tệp"
          action={
            <Badge>
              <Check size={13} />
              Hoàn tất
            </Badge>
          }
        >
          <div className="result-grid">
            {[
              ["Kích thước gốc", bytes(result.package.original_size)],
              ["Kích thước sau mã hóa", bytes(result.package.encrypted_size)],
              [
                "Thời gian mã hóa",
                number(result.package.encryption_time_ms!, 1) + " ms",
              ],
              ["Thời gian tải lên", number(result.uploadMs, 1) + " ms"],
              ["Người nhận", recipient?.full_name],
              ["Thuật toán", "AES-GCM + RSA-OAEP"],
            ].map(([k, v]) => (
              <div key={k}>
                <small>{k}</small>
                <strong>{v}</strong>
              </div>
            ))}
          </div>
          <p className="mono muted">
            Mã định danh tệp: {result.package.file_id}
          </p>
          <Link
            className="btn"
            to={"/app/files?file=" + result.package.file_id}
          >
            Xem tệp đã mã hóa <ArrowRight size={16} />
          </Link>
        </Panel>
      )}
    </>
  );
}
