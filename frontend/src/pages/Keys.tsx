import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { QRCodeCanvas } from "qrcode.react";
import {
  KeyRound,
  Plus,
  Download,
  LockKeyhole,
  ShieldCheck,
  Copy,
  LoaderCircle,
  History,
  ArrowUpRight,
  QrCode,
} from "lucide-react";
import { api, send, saveBlob, ApiError } from "../services/api";
import { createFingerprintQr } from "../crypto/fingerprintQr";
import {
  generateKey,
  encryptPrivateForVault,
  reencryptPrivateForVault,
  decryptPrivateFromVault,
  decryptPrivateFromRecovery,
} from "../crypto/vault";
import { useVault } from "../contexts/VaultContext";
import {
  PageTitle,
  Panel,
  Badge,
  SecurityNote,
  Modal,
  Loading,
  ErrorState,
  Empty,
  date,
} from "../components/UI";
import type { PublicKey } from "../types";
export default function Keys() {
  const { localKey, setLocalKey, notify, user } = useVault(),
    qc = useQueryClient(),
    qrCanvas = useRef<HTMLCanvasElement>(null),
    [qrKey, setQrKey] = useState<PublicKey | null>(null),
    [mode, setMode] = useState<"generate" | "change-pin" | "recover-pin" | null>(null),
    [pin, setPin] = useState(""),
    [currentPin, setCurrentPin] = useState(""),
    [newPin, setNewPin] = useState(""),
    [confirmPin, setConfirmPin] = useState(""),
    [recoveryInput, setRecoveryInput] = useState(""),
    [recoveryCode, setRecoveryCode] = useState(""),
    [hasRecovery, setHasRecovery] = useState(false),
    [vaultConfigured, setVaultConfigured] = useState(false),
    [vaultStatusLoading, setVaultStatusLoading] = useState(true),
    [vaultStatusError, setVaultStatusError] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const query = useQuery<{ keys: PublicKey[] }>({
    queryKey: ["keys"],
    queryFn: () => api("/keys/me"),
  });
  useEffect(() => {
    let active = true;
    setVaultStatusLoading(true);
    setVaultStatusError("");
    api<{ recovery_enabled: boolean }>("/keys/private-vault")
      .then((data) => {
        if (active) {
          setVaultConfigured(true);
          setHasRecovery(data.recovery_enabled);
        }
      })
      .catch((e) => {
        if (active) {
          if (e instanceof ApiError && e.status === 404) {
            setVaultConfigured(false);
            setHasRecovery(false);
          } else {
            setVaultStatusError((e as Error).message);
          }
        }
      })
      .finally(() => {
        if (active) setVaultStatusLoading(false);
      });
    return () => { active = false; };
  }, [user?.id]);
  async function unlockWithPin() {
    setBusy(true); setError("");
    try {
      const data = await api<{ encrypted_private_key: string; recovery_enabled: boolean }>("/keys/private-vault");
      const local = await decryptPrivateFromVault(data.encrypted_private_key, pin);
      const registered = query.data?.keys.find(k => k.fingerprint_sha256 === local.fingerprint);
      if (!registered) throw new Error("Khóa trong kho chưa được đăng ký cho tài khoản này.");
      setHasRecovery(data.recovery_enabled);
      setLocalKey(local); setPin(""); setMode(null); notify("Đã mở khóa bí mật trong phiên hiện tại.");
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  async function savePrivateVault(privateKey: CryptoKey, unlockPin: string) {
    const result = await encryptPrivateForVault(privateKey, unlockPin);
    await send("/keys/private-vault", { encrypted_private_key: result.encryptedPrivateKey }, "PUT");
    setVaultConfigured(true);
    setHasRecovery(true);
    return result.recoveryCode;
  }
  const pins = JSON.parse(
    localStorage.getItem("vault-public-pins-" + user?.id) || "{}",
  ) as Record<
    string,
    { fingerprint: string; version: number; verified_at: string }
  >;
  function downloadQr() {
    if (!qrKey || !qrCanvas.current) {
      notify("Mã QR chưa sẵn sàng để tải.", true);
      return;
    }
    qrCanvas.current.toBlob((blob) => {
      if (!blob) {
        notify("Không thể tạo ảnh mã QR.", true);
        return;
      }
      saveBlob(blob, `securevault-key-v${qrKey.key_version}-verification.png`);
    }, "image/png");
  }
  async function act() {
    setBusy(true);
    setError("");
    try {
      if (mode === "generate") {
        if (!/^\d{6}$/.test(pin)) throw new Error("PIN cần đúng 6 chữ số.");
        if (pin !== confirmPin) throw new Error("PIN xác nhận không khớp.");
        const result = await generateKey();
        await send("/keys/public", { public_key_pem: result.local.publicPEM });
        const code = await savePrivateVault(result.local.privateKey, pin);
        setLocalKey(result.local);
        setRecoveryCode(code);
        notify("Đã tạo khóa và lưu bản mã vào kho tài khoản.");
      }
      setPin("");
      setConfirmPin("");
      setMode(null);
      qc.invalidateQueries({ queryKey: ["keys"] });
      qc.invalidateQueries({ queryKey: ["users"] });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function saveNewPin(local: Awaited<ReturnType<typeof decryptPrivateFromVault>>, oldValue: string) {
    if (!/^\d{6}$/.test(newPin)) throw new Error("PIN mới cần đúng 6 chữ số.");
    if (newPin !== confirmPin) throw new Error("PIN mới xác nhận không khớp.");
    const registered = query.data?.keys.some(k => k.fingerprint_sha256 === local.fingerprint);
    if (!registered) throw new Error("Khóa bí mật không khớp với khóa đã đăng ký.");
    const result = await reencryptPrivateForVault(local.privateKey, newPin, oldValue);
    await send("/keys/private-vault", { encrypted_private_key: result.encryptedPrivateKey }, "PUT");
    setLocalKey(local);
    setVaultConfigured(true);
    setHasRecovery(true);
    setRecoveryCode(result.recoveryCode || "");
    setCurrentPin("");
    setNewPin("");
    setConfirmPin("");
    setRecoveryInput("");
    setMode(null);
    notify("Đã cập nhật PIN, khóa bí mật hiện tại vẫn được giữ nguyên.");
  }
  async function changePin() {
    setBusy(true);
    setError("");
    try {
      const data = await api<{ encrypted_private_key: string }>("/keys/private-vault");
      const local = await decryptPrivateFromVault(data.encrypted_private_key, currentPin);
      await saveNewPin(local, data.encrypted_private_key);
      if (!localKey) setLocalKey(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function recoverPin() {
    setBusy(true);
    setError("");
    try {
      const data = await api<{ encrypted_private_key: string; recovery_enabled: boolean }>("/keys/private-vault");
      if (!data.recovery_enabled) throw new Error("Kho khóa chưa có mã khôi phục. Hãy đổi PIN khi còn nhớ PIN hiện tại để thiết lập mã khôi phục.");
      const local = await decryptPrivateFromRecovery(data.encrypted_private_key, recoveryInput);
      await saveNewPin(local, data.encrypted_private_key);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function register() {
    if (!localKey) return;
    try {
      await send("/keys/public", { public_key_pem: localKey.publicPEM });
      qc.invalidateQueries();
      notify("ÄÃ£ Ä‘Äƒng kÃ½ khÃ³a cÃ´ng khai.");
    } catch (e) {
      notify((e as Error).message, true);
    }
  }
  return (
    <>
      <PageTitle
        eyebrow="TRUNG TÂM QUẢN LÝ KHÓA"
        title="Bạn giữ khóa. Bạn kiểm soát."
        description="Tạo khóa trên thiết bị, mã hóa bằng PIN trước khi lưu và xác minh qua kênh độc lập."
      >
        <button
          className="btn btn-primary"
          disabled={vaultStatusLoading || !!vaultStatusError}
          onClick={() => {
            setMode("generate");
            setError("");
            setConfirmPin("");
          }}
        >
          <Plus size={17} />
          Tạo cặp khóa RSA
        </button>
      </PageTitle>
      <div className="key-summary">
        <div className="key-summary-icon">
          <KeyRound size={36} />
        </div>
        <div>
          <Badge tone={localKey ? "green" : "purple"}>
            {localKey ? "ĐÃ MỞ TRONG PHIÊN HIỆN TẠI" : "KHÓA BÍ MẬT ĐANG KHÓA"}
          </Badge>
          <h2>
            {localKey
              ? "Sẵn sàng giải mã trên thiết bị này"
              : "Khóa bí mật do bạn quản lý"}
          </h2>
          <p>
            {localKey
              ? "Khóa được giữ trong bộ nhớ máy khách và sẽ bị xóa khi đăng xuất, khóa phiên hoặc hết thời gian không thao tác."
              : "Đăng ký PIN 6 số để lưu khóa đã mã hóa trong kho tài khoản. PIN và khóa rõ không được gửi lên máy chủ."}
          </p>
        </div>
        {localKey && (
          <button
            className="btn"
            onClick={() => {
              setLocalKey(null);
              notify("Đã khóa phiên sử dụng khóa bí mật trên thiết bị này.");
            }}
          >
            <LockKeyhole size={16} />
            Khóa lại
          </button>
        )}
        {vaultConfigured && (
          <button className="btn" onClick={() => { setError(""); setMode("change-pin"); }}>
            Đổi PIN
          </button>
        )}
      </div>
      {!localKey && <Panel title={vaultConfigured ? "Mở khóa bí mật" : "Đăng ký PIN mở khóa"} subtitle="PIN 6 số dùng để mở khóa trên thiết bị. Máy chủ chỉ lưu bản khóa đã mã hóa.">
        <form className="inline-form" onSubmit={e => { e.preventDefault(); if (!vaultStatusLoading && !vaultStatusError) vaultConfigured ? unlockWithPin() : setMode("generate"); }}>
          <label>PIN 6 chữ số<input type="password" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="off" required disabled={vaultStatusLoading || !!vaultStatusError} value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, "").slice(0,6))} /></label>
          <button type="button" className="btn btn-primary" disabled={busy || vaultStatusLoading || !!vaultStatusError || pin.length !== 6} onClick={() => vaultConfigured ? unlockWithPin() : (setMode("generate"), setError(""))}>{vaultConfigured ? "Mở khóa" : "Tạo khóa và đăng ký PIN"}</button>
        </form>
        {vaultStatusError && <p className="form-error" role="alert">{vaultStatusError}</p>}
        {vaultConfigured && hasRecovery && (
          <button className="btn btn-small mt" onClick={() => { setError(""); setMode("recover-pin"); }}>
            Quên PIN?
          </button>
        )}
        {vaultConfigured && !hasRecovery && (
          <p className="muted mt">
            Kho khóa chưa có mã khôi phục. Khi còn nhớ PIN, hãy chọn “Đổi PIN” để thiết lập mã khôi phục.
          </p>
        )}
        {error && !mode && <p className="form-error" role="alert">{error}</p>}
      </Panel>}
      <div className="keys-layout">
        <Panel
          title="Khóa công khai đã đăng ký"
          subtitle="Lịch sử phiên bản khóa; tệp cũ vẫn cần đúng khóa bí mật tương ứng để giải mã"
          action={<Badge tone="purple">RSA-3072</Badge>}
        >
          {query.isPending ? (
            <Loading />
          ) : query.isError ? (
            <ErrorState error={query.error} retry={query.refetch} />
          ) : query.data.keys.length ? (
            <div className="key-list">
              {query.data.keys.map((k) => (
                <div className="key-card" key={k.id}>
                  <div className="key-card-head">
                    <span className="key-icon">
                      <KeyRound size={22} />
                    </span>
                    <div>
                      <h3>
                        Khóa mã hóa cá nhân <span>v{k.key_version}</span>
                      </h3>
                      <small>Ngày tạo {date(k.created_at)}</small>
                    </div>
                    <Badge tone={k.status === "active" ? "green" : "gray"}>
                      {k.status === "active"
                        ? "Đang hoạt động"
                        : "Ngừng dùng cho tệp mới"}
                    </Badge>
                  </div>
                  <small className="eyebrow">
                    DẤU VÂN TAY SHA-256 CỦA KHÓA CÔNG KHAI
                  </small>
                  <code className="fingerprint-value">
                    {k.fingerprint_sha256.match(/.{1,4}/g)?.join(" ")}
                  </code>
                  <div className="key-card-actions">
                    <span>
                      <ShieldCheck size={14} />{" "}
                      {localKey?.fingerprint === k.fingerprint_sha256
                        ? "Khớp với khóa đang mở"
                        : "Khóa công khai định dạng SPKI"}
                    </span>
                    {k.status === "active" && (
                      localKey?.fingerprint === k.fingerprint_sha256 ? (
                        <button
                          className="btn btn-small"
                          onClick={() => setQrKey(k)}
                        >
                          <QrCode size={13} />
                          Hiển thị QR
                        </button>
                      ) : (
                        <small className="qr-unavailable">
                          Mở khóa đúng khóa bí mật để hiển thị QR.
                        </small>
                      )
                    )}
                    <button
                      className="btn btn-small"
                      onClick={() =>
                        navigator.clipboard
                          .writeText(k.fingerprint_sha256)
                          .then(() => notify("Đã sao chép dấu vân tay khóa."))
                          .catch(() =>
                            notify("Không truy cập được clipboard.", true),
                          )
                      }
                    >
                      <Copy size={13} />
                      Sao chép dấu vân tay
                    </button>
                    <button
                      className="btn btn-small"
                      onClick={() =>
                        saveBlob(
                          new Blob([k.public_key_pem]),
                          `securevault-public-v${k.key_version}.pem`,
                        )
                      }
                    >
                      <Download size={13} />
                      Xuất khóa công khai
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <Empty
              title="Chưa đăng ký khóa công khai"
              text="Tạo cặp khóa mới hoặc nhập khóa hiện có, sau đó đăng ký khóa công khai tương ứng."
            />
          )}
          {localKey &&
            !query.data?.keys.some(
              (k) => k.fingerprint_sha256 === localKey.fingerprint,
            ) && (
              <button className="btn btn-primary mt" onClick={register}>
                Đăng ký khóa công khai tương ứng <ArrowUpRight size={16} />
              </button>
            )}
        </Panel>
        <div>
          <Panel
            title="Nguyên tắc bảo vệ khóa"
            subtitle="Những điều cần biết khi tự quản lý khóa"
          >
            <div className="key-guidance">
              <div>
                <LockKeyhole />
                <h4>Mã hóa khóa trước khi lưu</h4>
                <p>
                  Khóa bí mật được mã hóa bằng PIN trên thiết bị trước khi lưu. API
                  chỉ lưu bản khóa đã mã hóa, không nhận PIN hoặc khóa rõ.
                </p>
              </div>
              <div>
                <History />
                <h4>Giữ các phiên bản khóa cũ</h4>
                <p>
                  Xoay khóa chỉ thay đổi khóa dùng cho những lần chia sẻ tiếp
                  theo. Tệp cũ vẫn cần đúng khóa bí mật tương ứng.
                </p>
              </div>
              <div>
                <ShieldCheck />
                <h4>Xác minh lại khi khóa thay đổi</h4>
                <p>
                  Khi người nhận thay khóa công khai, cần đối chiếu lại dấu vân
                  tay khóa qua kênh độc lập.
                </p>
              </div>
            </div>
          </Panel>
          <SecurityNote>
            Mất khóa bí mật hoặc PIN có thể khiến bạn không còn
            giải mã được tệp. Quản trị viên không có khóa dự phòng để giải mã
            thay bạn.
          </SecurityNote>
        </div>
      </div>
      <Panel
        className="mt"
        title="Khóa công khai đã được xác minh độc lập"
        subtitle="Các dấu vân tay khóa đã đối chiếu trên thiết bị này; khóa bí mật không lưu tại đây"
      >
        {Object.entries(pins).length ? (
          <div className="pin-list">
            {Object.entries(pins).map(([id, p]) => (
              <div key={id}>
                <ShieldCheck size={18} />
                <span>
                  Người dùng #{id} · v{p.version}
                  <small>{date(p.verified_at)}</small>
                </span>
                <code>{p.fingerprint}</code>
              </div>
            ))}
          </div>
        ) : (
          <Empty
            title="Chưa xác minh dấu vân tay khóa nào"
            text="Xác minh người nhận khi tải lên hoặc chia sẻ tệp. Thiết bị chỉ lưu dấu vân tay khóa công khai."
          />
        )}
      </Panel>
      {mode && (
        <Modal
          title={
            mode === "generate"
              ? "Tạo cặp khóa RSA-3072"
              : mode === "change-pin"
                ? "Đổi PIN khóa bí mật"
                : "Khôi phục PIN khóa bí mật"
          }
          onClose={() => {
            if (!busy) {
              setMode(null);
              setCurrentPin("");
              setNewPin("");
              setConfirmPin("");
              setRecoveryInput("");
              setError("");
            }
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (mode === "generate") act();
              else if (mode === "change-pin") changePin();
              else recoverPin();
            }}
          >
            {mode === "generate" && (
              <>
                <label>PIN mở khóa (6 chữ số)
                  <input type="password" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={pin} autoComplete="new-password" onChange={e => setPin(e.target.value.replace(/\D/g, "").slice(0,6))} />
                </label>
                <label>Xác nhận PIN
                  <input type="password" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={confirmPin} autoComplete="new-password" onChange={e => setConfirmPin(e.target.value.replace(/\D/g, "").slice(0,6))} />
                </label>
                <SecurityNote>
                  Khóa được tạo và mã hóa bằng PIN trên thiết bị. Mã khôi phục sẽ được tạo để bạn có thể đặt lại PIN mà không mất khóa.
                </SecurityNote>
              </>
            )}
            {mode === "change-pin" && (
              <>
                <label>PIN hiện tại
                  <input type="password" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={currentPin} autoComplete="current-password" onChange={e => setCurrentPin(e.target.value.replace(/\D/g, "").slice(0,6))} />
                </label>
                <SecurityNote>
                  Khóa bí mật hiện tại được giữ nguyên. Mã khôi phục mới sẽ được tạo và hiển thị một lần; mã cũ sẽ hết hiệu lực.
                </SecurityNote>
              </>
            )}
            {mode === "recover-pin" && (
              <>
                <label>Mã khôi phục
                  <input type="text" autoComplete="off" required value={recoveryInput} onChange={e => setRecoveryInput(e.target.value)} />
                </label>
                <SecurityNote>
                  Mã khôi phục sẽ mở khóa bí mật để mã hóa lại bằng PIN mới. Khóa và khả năng giải mã tệp cũ được giữ nguyên; mã khôi phục cũ sẽ hết hiệu lực và được thay bằng mã mới.
                </SecurityNote>
              </>
            )}
            {mode !== "generate" && (
              <>
                <label>PIN mới (6 chữ số)
                  <input type="password" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={newPin} autoComplete="new-password" onChange={e => setNewPin(e.target.value.replace(/\D/g, "").slice(0,6))} />
                </label>
                <label>Xác nhận PIN mới
                  <input type="password" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={confirmPin} autoComplete="new-password" onChange={e => setConfirmPin(e.target.value.replace(/\D/g, "").slice(0,6))} />
                </label>
              </>
            )}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button
              className="btn btn-primary full-width"
              disabled={
                busy ||
                (mode === "generate" && (pin.length !== 6 || confirmPin.length !== 6)) ||
                (mode === "change-pin" && (currentPin.length !== 6 || newPin.length !== 6 || confirmPin.length !== 6)) ||
                (mode === "recover-pin" && (!recoveryInput.trim() || newPin.length !== 6 || confirmPin.length !== 6))
              }
            >
              {busy ? (
                <LoaderCircle className="spin" size={17} />
              ) : (
                <KeyRound size={17} />
              )}{" "}
              {busy
                ? "Đang xử lý trên thiết bị…"
                : mode === "generate"
                  ? "Tạo khóa và đăng ký PIN"
                  : mode === "change-pin"
                    ? "Đổi PIN"
                    : "Khôi phục và đặt PIN mới"}
            </button>
          </form>
        </Modal>
      )}
      {recoveryCode && (
        <Modal
          title="Lưu mã khôi phục"
          onClose={() => {
            setRecoveryCode("");
            notify("Mã đã ẩn. Nếu chưa lưu, hãy đổi PIN khi còn nhớ để tạo mã khôi phục mới.", true);
          }}
        >
          <p>
            Hãy lưu mã này ở nơi riêng và an toàn. Mã chỉ được hiển thị lần này; ai có mã có thể đặt lại PIN và mở khóa bí mật của bạn.
          </p>
          <code style={{ display: "block", overflowWrap: "anywhere", padding: "14px", margin: "16px 0" }}>
            {recoveryCode.match(/.{1,4}/g)?.join("-")}
          </code>
          <div className="key-card-actions">
            <button
              className="btn"
              onClick={() =>
                navigator.clipboard
                  .writeText(recoveryCode)
                  .then(() => notify("Đã sao chép mã khôi phục."))
                  .catch(() => notify("Không truy cập được clipboard.", true))
              }
            >
              <Copy size={14} /> Sao chép mã
            </button>
            <button
              className="btn btn-primary"
              onClick={() => {
                setRecoveryCode("");
                notify("Đã hoàn tất lưu mã khôi phục.");
              }}
            >
              Tôi đã lưu mã khôi phục
            </button>
          </div>
        </Modal>
      )}
      {qrKey && (
        <Modal
          title={`QR xác minh khóa v${qrKey.key_version}`}
          onClose={() => setQrKey(null)}
        >
          <p>
            Cho người gửi quét mã này từ thiết bị của bạn. Mã chỉ chứa dấu vân
            tay và định danh khóa công khai, không chứa khóa bí mật hoặc PIN.
          </p>
          <div className="fingerprint-qr-display">
            <QRCodeCanvas
              ref={qrCanvas}
              value={createFingerprintQr(qrKey)}
              size={240}
              level="M"
              marginSize={4}
            />
          </div>
          <div className="key-card-actions">
            <button className="btn btn-primary" onClick={downloadQr}>
              <Download size={14} />
              Tải ảnh QR
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}




