import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, initCSRF, send } from "../services/api";
import type { User } from "../types";
import type { LocalKey } from "../crypto/vault";
interface Value {
  user: User | null;
  loading: boolean;
  authError: string;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  localKey: LocalKey | null;
  setLocalKey: (key: LocalKey | null) => void;
  notify: (text: string, error?: boolean) => void;
  theme: string;
  toggleTheme: () => void;
}
const Context = createContext<Value>(null!);
export function VaultProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null),
    [loading, setLoading] = useState(true),
    [authError, setAuthError] = useState(""),
    [localKey, setLocalKey] = useState<LocalKey | null>(null),
    [toast, setToast] = useState<{ text: string; error: boolean } | null>(null),
    [theme, setTheme] = useState(localStorage.getItem("vault-theme") || "dark"),
    qc = useQueryClient(),
    authRevision = useRef(0);
  const refresh = useCallback(async () => {
    const d = await api("/auth/me");
    setUser(d.user);
  }, []);
  useEffect(() => {
    let active = true;
    const revision = authRevision.current;
    const applies = () => active && authRevision.current === revision;
    initCSRF()
      .then(async () => {
        try {
          const d = await api("/auth/me");
          if (applies()) setUser(d.user);
        } catch {
          if (applies()) setUser(null);
        }
      })
      .catch((e) => {
        if (applies()) setAuthError(e.message);
      })
      .finally(() => {
        if (applies()) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("vault-theme", theme);
  }, [theme]);
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(null), 6000);
      return () => clearTimeout(t);
    }
  }, [toast]);
  // Discard private-key references after 15 minutes without client interaction.
  useEffect(() => {
    if (!localKey) return;
    let timer: ReturnType<typeof setTimeout>;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setLocalKey(null), 15 * 60 * 1000);
    };
    reset();
    window.addEventListener("pointerdown", reset);
    window.addEventListener("keydown", reset);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", reset);
      window.removeEventListener("keydown", reset);
    };
  }, [localKey]);
  const notify = (text: string, error = false) => setToast({ text, error });
  async function login(email: string, password: string) {
    authRevision.current++;
    try {
      const d = await send("/auth/login", { email, password });
      setLocalKey(null);
      qc.clear();
      setUser(d.user);
      setAuthError("");
    } finally {
      setLoading(false);
    }
  }
  async function logout() {
    authRevision.current++;
    await send("/auth/logout", {});
    setLocalKey(null);
    setUser(null);
    qc.clear();
    await initCSRF();
  }
  return (
    <Context.Provider
      value={{
        user,
        loading,
        authError,
        login,
        logout,
        refresh,
        localKey,
        setLocalKey,
        notify,
        theme,
        toggleTheme: () => setTheme((t) => (t === "dark" ? "light" : "dark")),
      }}
    >
      {children}
      {toast && (
        <div
          role="status"
          className={"toast " + (toast.error ? "toast-error" : "")}
        >
          <span>{toast.error ? "!" : "✓"}</span>
          {toast.text}
          <button onClick={() => setToast(null)} aria-label="Đóng thông báo">
            ×
          </button>
        </div>
      )}
    </Context.Provider>
  );
}
export const useVault = () => useContext(Context);
