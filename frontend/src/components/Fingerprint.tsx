import { useCallback, useEffect, useRef, useState } from "react";
import { BrowserQRCodeReader } from "@zxing/browser";
import { ShieldCheck, AlertTriangle, ScanQrCode, ImageUp } from "lucide-react";
import type { PublicKey } from "../types";
import { publicFingerprint } from "../crypto/vault";
import { parseFingerprintQr } from "../crypto/fingerprintQr";
import { useVault } from "../contexts/VaultContext";
import { Modal } from "./UI";

function CameraScanner({
  onScan,
  onClose,
}: {
  onScan: (value: string) => void;
  onClose: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const callbacks = useRef({ onScan, onClose });
  const [error, setError] = useState("");

  useEffect(() => {
    callbacks.current = { onScan, onClose };
  }, [onScan, onClose]);

  useEffect(() => {
    let active = true;
    let controls: { stop: () => void } | undefined;
    const reader = new BrowserQRCodeReader();
    const element = video.current;
    if (!element) {
      setError("Không thể khởi tạo camera.");
      return;
    }

    reader
      .decodeFromVideoDevice(undefined, element, (result) => {
        if (!result || !active) return;
        active = false;
        controls?.stop();
        callbacks.current.onScan(result.getText());
        callbacks.current.onClose();
      })
      .then((scanner) => {
        controls = scanner;
        if (!active) scanner.stop();
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            cause instanceof Error
              ? `Không mở được camera: ${cause.message}`
              : "Không mở được camera. Hãy kiểm tra quyền truy cập camera.",
          );
        }
      });

    return () => {
      active = false;
      controls?.stop();
    };
  }, []);

  return (
    <Modal title="Quét mã QR xác minh" onClose={onClose}>
      <p>Đưa mã QR do người nhận cung cấp vào khung hình.</p>
      <video
        ref={video}
        className="fingerprint-camera"
        autoPlay
        muted
        playsInline
        aria-label="Khung quét mã QR"
      />
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : (
        <p className="muted">
          Camera chỉ được dùng để đọc mã QR ngay trên thiết bị.
        </p>
      )}
    </Modal>
  );
}

export function Fingerprint({
  recipient,
  onVerified,
}: {
  recipient: PublicKey;
  onVerified: (value: boolean) => void;
}) {
  const [value, setValue] = useState(""),
    [checked, setChecked] = useState(false),
    [error, setError] = useState(""),
    [verified, setVerified] = useState(false),
    [scanNotice, setScanNotice] = useState(""),
    [cameraOpen, setCameraOpen] = useState(false),
    [imageBusy, setImageBusy] = useState(false),
    { user } = useVault();
  const imageInput = useRef<HTMLInputElement>(null);

  const acceptQr = useCallback(
    (raw: string) => {
      try {
        const payload = parseFingerprintQr(raw);
        if (
          payload.user_id !== recipient.user_id ||
          payload.key_id !== recipient.id ||
          payload.key_version !== recipient.key_version ||
          payload.fingerprint_sha256 !== recipient.fingerprint_sha256
        ) {
          throw new Error(
            "Mã QR không khớp với khóa hiện tại của người nhận đã chọn.",
          );
        }
        setValue(payload.fingerprint_sha256);
        setChecked(false);
        setVerified(false);
        onVerified(false);
        setError("");
        setScanNotice(
          "Đã đọc QR khớp với khóa người nhận. Hãy xác nhận bạn nhận mã qua kênh độc lập.",
        );
      } catch (cause) {
        setError((cause as Error).message);
        setScanNotice("");
        onVerified(false);
      }
    },
    [onVerified, recipient],
  );

  async function scanImage(file?: File) {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setError("Ảnh mã QR không được vượt quá 10 MiB.");
      return;
    }
    setImageBusy(true);
    setError("");
    const url = URL.createObjectURL(file);
    try {
      const result = await new BrowserQRCodeReader().decodeFromImageUrl(url);
      acceptQr(result.getText());
    } catch (cause) {
      setError(
        cause instanceof Error && cause.message.includes("SecureVault")
          ? cause.message
          : "Không đọc được mã QR trong ảnh. Hãy chọn ảnh rõ nét có chứa mã QR.",
      );
      setScanNotice("");
    } finally {
      URL.revokeObjectURL(url);
      setImageBusy(false);
    }
  }

  async function verify() {
    try {
      const normalized = value.replace(/[:\s-]/g, "").toLowerCase();
      if (
        !checked ||
        normalized !== recipient.fingerprint_sha256 ||
        (await publicFingerprint(recipient.public_key_pem)) !== normalized
      )
        throw new Error(
          "Dấu vân tay khóa chưa khớp hoặc bạn chưa xác nhận việc đối chiếu qua kênh độc lập.",
        );
      const key = "vault-public-pins-" + user?.id;
      const pins = JSON.parse(localStorage.getItem(key) || "{}");
      pins[recipient.user_id] = {
        fingerprint: normalized,
        version: recipient.key_version,
        verified_at: new Date().toISOString(),
      };
      localStorage.setItem(key, JSON.stringify(pins));
      setVerified(true);
      onVerified(true);
      setError("");
      setScanNotice("");
    } catch (e) {
      setError((e as Error).message);
      onVerified(false);
    }
  }
  return (
    <div className="fingerprint-box">
      <div className="fingerprint-heading">
        <ShieldCheck size={18} />
        <strong>Xác minh danh tính người nhận</strong>
      </div>
      <p>
        Quét QR do người nhận hiển thị trên thiết bị của họ hoặc đối chiếu dấu
        vân tay qua kênh độc lập. Không tự lấy mã từ cùng trang chọn người nhận.
      </p>
      {verified ? (
        <div className="verified-message">
          <ShieldCheck size={16} /> Đã xác minh dấu vân tay khóa qua kênh độc
          lập cho thao tác này.
        </div>
      ) : (
        <>
          <div className="fingerprint-qr-actions">
            <button
              type="button"
              className="btn btn-small"
              onClick={() => setCameraOpen(true)}
            >
              <ScanQrCode size={15} />
              Quét QR bằng camera
            </button>
            <button
              type="button"
              className="btn btn-small"
              onClick={() => imageInput.current?.click()}
              disabled={imageBusy}
            >
              <ImageUp size={15} />
              {imageBusy ? "Đang đọc ảnh…" : "Chọn ảnh QR"}
            </button>
            <input
              ref={imageInput}
              type="file"
              accept="image/*"
              aria-label="Chọn ảnh QR"
              hidden
              onChange={(event) => {
                void scanImage(event.target.files?.[0]);
                event.currentTarget.value = "";
              }}
            />
          </div>
          {scanNotice && (
            <p className="qr-scan-status" role="status">
              <ShieldCheck size={15} />
              {scanNotice}
            </p>
          )}
          <label>
            Dấu vân tay khóa nhận qua kênh tin cậy
            <input
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setChecked(false);
                setScanNotice("");
                onVerified(false);
              }}
              placeholder="Dán dấu vân tay khóa do người nhận cung cấp độc lập"
              autoComplete="off"
            />
          </label>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
            />
            Tôi đã đối chiếu với người nhận qua kênh độc lập với máy chủ này.
          </label>
          <button type="button" className="btn btn-small" onClick={verify}>
            <ShieldCheck size={15} />
            Xác minh dấu vân tay khóa
          </button>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <small className="muted">
            <AlertTriangle size={12} /> Chỉ đọc dấu vân tay trên trang này chưa
            đủ để xác minh danh tính người nhận.
          </small>
        </>
      )}
      {cameraOpen && (
        <CameraScanner onScan={acceptQr} onClose={() => setCameraOpen(false)} />
      )}
    </div>
  );
}
