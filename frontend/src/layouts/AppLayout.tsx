import { actionLabel } from "../lib/presentation";
import { useState, useEffect } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  LayoutDashboard,
  CloudUpload,
  FolderLock,
  Inbox,
  Send,
  KeyRound,
  FlaskConical,
  ScrollText,
  ChartNoAxesCombined,
  Network,
  Settings,
  Search,
  Bell,
  Sun,
  Moon,
  LogOut,
  ChevronRight,
  ShieldCheck,
  Menu,
  X,
  LockKeyhole,
  BookOpen,
} from "lucide-react";
import { Brand, date } from "../components/UI";
import { useVault } from "../contexts/VaultContext";
import { api } from "../services/api";
import type { Overview } from "../types";
const nav = [
  {
    group: "KHÔNG GIAN LÀM VIỆC",
    items: [
      ["overview", "Tổng quan", LayoutDashboard],
      ["upload", "Mã hóa và tải lên", CloudUpload],
      ["files", "Tệp của tôi", FolderLock],
      ["received", "Được chia sẻ với tôi", Inbox],
      ["sent", "Tôi đã chia sẻ", Send],
    ],
  },
  {
    group: "TRUNG TÂM BẢO MẬT",
    items: [
      ["keys", "Quản lý khóa", KeyRound],
      ["lab", "Phòng thử nghiệm bảo mật", FlaskConical],
      ["audit", "Nhật ký kiểm toán", ScrollText],
      ["analytics", "Đánh giá hiệu năng", ChartNoAxesCombined],
      ["architecture", "Kiến trúc hệ thống", Network],
    ],
  },
  {
    group: "TÙY CHỌN",
    items: [
      ["help", "Hướng dẫn sử dụng", BookOpen],
      ["settings", "Cài đặt", Settings],
    ],
  },
] as const;
export default function AppLayout() {
  const reducedMotion = useReducedMotion();
  const { user, logout, notify, theme, toggleTheme, localKey } = useVault(),
    [search, setSearch] = useState(""),
    [notifications, setNotifications] = useState(false),
    [mobile, setMobile] = useState(false),
    location = useLocation(),
    navigate = useNavigate();
  const { data } = useQuery<Overview>({
    queryKey: ["overview"],
    queryFn: () => api("/dashboard/overview"),
    refetchInterval: 30000,
  });
  const health = useQuery({
    queryKey: ["health"],
    queryFn: () => api("/health"),
    refetchInterval: 30000,
  });
  const current =
    nav
      .map((g) => g.items.find((i) => location.pathname.endsWith(i[0]))?.[1])
      .find(Boolean) || "Không gian làm việc";
  useEffect(() => {
    document.title = `${current} | SecureVault`;
  }, [current]);
  return (
    <div className="app-shell">
      <aside className={"sidebar " + (mobile ? "open" : "")}>
        <NavLink to="/" className="brand-link">
          <Brand />
        </NavLink>
        <button
          className="sidebar-close icon-btn"
          onClick={() => setMobile(false)}
          aria-label="Đóng trình đơn"
        >
          <X />
        </button>
        <div className="workspace-select">
          <span className="workspace-avatar">CN</span>
          <div>
            Không gian cá nhân<small>SecureVault · Thực nghiệm cục bộ</small>
          </div>
          <ChevronRight size={15} />
        </div>
        <nav>
          {nav.map((group) => (
            <div className="nav-group" key={group.group}>
              <small>{group.group}</small>
              {group.items.map(([path, label, Icon]) => (
                <NavLink
                  onClick={() => setMobile(false)}
                  key={path}
                  aria-label={label}
                  to={"/app/" + path}
                  className={({ isActive }) =>
                    isActive ? "nav-item active" : "nav-item"
                  }
                >
                  <Icon size={18} />
                  <span>{label}</span>
                  {path === "lab" && <span className="nav-pill">4 KB</span>}
                  {path === "received" && !!data?.received_files && (
                    <span className="nav-count">{data.received_files}</span>
                  )}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="local-shield">
            <ShieldCheck size={25} />
            <div>
              Mã hóa ngay từ thiết kế<small>AES-256-GCM + RSA-3072</small>
            </div>
          </div>
          <button
            className="user-profile"
            onClick={() => navigate("/app/settings")}
          >
            <span className="avatar">{user?.full_name.slice(0, 1)}</span>
            <div>
              {user?.full_name}
              <small>
                {user?.role === "admin"
                  ? "Quản trị viên hệ thống"
                  : "Tài khoản cá nhân"}
              </small>
            </div>
            <Settings size={16} />
          </button>
        </div>
      </aside>
      {mobile && (
        <button
          className="mobile-overlay"
          onClick={() => setMobile(false)}
          aria-label="Đóng thanh điều hướng"
        />
      )}
      <div className="app-main">
        <header className="topbar">
          <button
            className="mobile-menu icon-btn"
            onClick={() => setMobile(true)}
            aria-label="Mở thanh điều hướng"
          >
            <Menu />
          </button>
          <div className="breadcrumb">
            Không gian làm việc <ChevronRight size={14} />
            <span>{current}</span>
          </div>
          <form
            className="global-search"
            onSubmit={(e) => {
              e.preventDefault();
              navigate("/app/files?scope=all&q=" + encodeURIComponent(search));
            }}
          >
            <Search size={17} />
            <input
              placeholder="Tìm trong kho tệp…"
              aria-label="Tìm kiếm toàn bộ kho tệp"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <kbd>↵</kbd>
          </form>
          <div className="topbar-right">
            <span className={"connection " + (health.isError ? "offline" : "")}>
              <i />
              {health.isError
                ? "Mất kết nối"
                : health.isPending
                  ? "Đang kết nối"
                  : "Hệ thống sẵn sàng"}
            </span>
            <button
              className="icon-btn"
              onClick={toggleTheme}
              aria-label="Đổi giao diện sáng hoặc tối"
            >
              {theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            <div className="notification-wrap">
              <button
                className="icon-btn"
                onClick={() => setNotifications(!notifications)}
                aria-label="Thông báo"
              >
                <Bell size={19} />
                {!!data?.activity.length && <i className="notification-dot" />}
              </button>
              {notifications && (
                <div className="notification-menu">
                  <h3>Hoạt động gần đây</h3>
                  {data?.activity.slice(0, 5).map((l) => (
                    <div key={l.id}>
                      <span>{actionLabel(l.action)}</span>
                      <small>{date(l.timestamp)}</small>
                    </div>
                  ))}
                  {!data?.activity.length && <p>Chưa có hoạt động nào.</p>}
                </div>
              )}
            </div>
            <div className="topbar-divider" />
            <button
              className="avatar small-avatar"
              onClick={() => navigate("/app/settings")}
              aria-label="Cài đặt tài khoản"
            >
              {user?.full_name.slice(0, 1)}
            </button>
            <button
              className="icon-btn"
              aria-label="Đăng xuất"
              onClick={() => logout().catch((e) => notify(e.message, true))}
            >
              <LogOut size={17} />
            </button>
          </div>
        </header>
        <motion.main
          key={location.pathname}
          className="main-content"
          initial={reducedMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
        >
          <Outlet />
        </motion.main>
        <footer className="app-footer">
          <span>
            <LockKeyhole size={13} /> Mã hóa tại máy khách · Bạn giữ khóa của
            mình
          </span>
          <span>
            SecureVault v1.0 <i />{" "}
            {localKey
              ? "Khóa đang mở trong phiên này"
              : "Khóa bí mật đang khóa"}
          </span>
        </footer>
      </div>
    </div>
  );
}
