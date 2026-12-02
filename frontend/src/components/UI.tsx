import { number } from "../lib/presentation";
import { useEffect, useRef, type ReactNode } from "react";
import {
  animate,
  motion,
  useMotionValue,
  useTransform,
  useReducedMotion,
} from "framer-motion";

export function AnimatedNumber({
  value,
  format,
}: {
  value: number;
  format?: (value: number) => string;
}) {
  const progress = useMotionValue(value),
    reduced = useReducedMotion();
  const display = useTransform(progress, (n) =>
    format ? format(Math.round(n)) : number(Math.round(n)),
  );
  useEffect(() => {
    if (reduced) {
      progress.set(value);
      return;
    }
    progress.set(0);
    const control = animate(progress, value, {
      duration: 0.7,
      ease: "easeOut",
    });
    return () => control.stop();
  }, [value, reduced, progress]);
  return <motion.span>{display}</motion.span>;
}
import {
  ShieldCheck,
  LockKeyhole,
  FileText,
  FileSpreadsheet,
  FileCode2,
  File,
  LoaderCircle,
  X,
  ArrowUpRight,
  RefreshCw,
} from "lucide-react";
export function Brand() {
  return (
    <div className="brand">
      <span className="brand-mark">
        <ShieldCheck size={24} />
      </span>
      <span>
        Secure<span className="brand-light">Vault</span>
        <small>TỆP CỦA BẠN. QUYỀN CỦA BẠN.</small>
      </span>
    </div>
  );
}
export function Badge({
  children,
  tone = "green",
}: {
  children: ReactNode;
  tone?: string;
}) {
  return <span className={"badge " + tone}>{children}</span>;
}
export function FileIcon({ mime = "" }: { mime?: string }) {
  const Icon = mime.includes("csv")
    ? FileSpreadsheet
    : mime.includes("pdf") || mime.includes("text")
      ? FileText
      : mime.includes("octet")
        ? FileCode2
        : File;
  return (
    <span
      className={
        "file-icon " +
        (mime.includes("pdf")
          ? "rose"
          : mime.includes("csv")
            ? "emerald"
            : mime.includes("text")
              ? "blue"
              : "violet")
      }
    >
      <Icon size={21} />
    </span>
  );
}
export function bytes(n: number) {
  return n >= 1048576
    ? `${number(n / 1048576, 2)} MiB`
    : n >= 1024
      ? `${number(n / 1024, 1)} KiB`
      : `${number(n)} B`;
}
export function date(s: string) {
  return new Date(s).toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}
export function Empty({
  title = "Kho tệp đã sẵn sàng",
  text = "Các tệp đã mã hóa sẽ được hiển thị tại đây.",
  children,
}: {
  title?: string;
  text?: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <LockKeyhole size={32} />
      </span>
      <h3>{title}</h3>
      <p>{text}</p>
      {children}
    </div>
  );
}
export function Loading() {
  return (
    <div className="loading" role="status">
      <LoaderCircle className="spin" size={24} /> Đang tải dữ liệu…
      <div className="skeleton" />
      <div className="skeleton" />
    </div>
  );
}
export function ErrorState({
  error,
  retry,
}: {
  error: unknown;
  retry: () => unknown;
}) {
  return (
    <div role="alert" className="error-state">
      <h3>Không tải được dữ liệu</h3>
      <p>{error instanceof Error ? error.message : String(error)}</p>
      <button className="btn" onClick={retry}>
        <RefreshCw size={16} />
        Thử lại
      </button>
    </div>
  );
}
export function PageTitle({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-title">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <div className="page-actions">{children}</div>
    </div>
  );
}
export function Panel({
  title,
  subtitle,
  children,
  action,
  className = "",
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <section className={"panel " + className}>
      <div className="panel-head">
        <div>
          <h3>{title}</h3>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
export function Modal({
  title,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => {
      d?.close();
    };
  }, []);
  return (
    <dialog
      className={"modal " + (wide ? "wide" : "")}
      ref={ref}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="modal-head">
        <h2>{title}</h2>
        <button
          className="icon-btn"
          onClick={onClose}
          aria-label="Đóng hộp thoại"
        >
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function SecurityNote({ children }: { children: ReactNode }) {
  return (
    <div className="security-note">
      <ShieldCheck size={19} />
      <p>{children}</p>
    </div>
  );
}
export function MiniArrow() {
  return <ArrowUpRight size={16} />;
}
