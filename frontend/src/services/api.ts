let csrf = "";
let csrfRequest: Promise<void> | null = null;
const base = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = "ApiError";
  }
}
export async function initCSRF() {
  if (csrfRequest) return csrfRequest;
  csrfRequest = (async () => {
    const r = await fetch(base + "/api/auth/csrf", { credentials: "include" });
    if (!r.ok) throw new Error("Không kết nối được API.");
    csrf = (await r.json()).csrf_token;
  })();
  try {
    await csrfRequest;
  } finally {
    csrfRequest = null;
  }
}
export async function api<T = any>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  if (options.method && options.method !== "GET" && !csrf) await initCSRF();
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData))
    headers.set("Content-Type", "application/json");
  if (options.method && options.method !== "GET")
    headers.set("X-CSRF-Token", csrf);
  const r = await fetch(base + "/api" + path, {
    ...options,
    headers,
    credentials: "include",
  });
  const data = await r
    .json()
    .catch(() => ({ error: "Phản hồi máy chủ không hợp lệ." }));
  if (!r.ok) throw new ApiError(data.error || `HTTP ${r.status}`, r.status);
  if (data.csrf_token) csrf = data.csrf_token;
  return data;
}
export function send(path: string, body: unknown, method = "POST") {
  return api(path, { method, body: JSON.stringify(body) });
}
export async function downloadAPI(path: string, name: string) {
  const r = await fetch(base + "/api" + path, { credentials: "include" });
  if (!r.ok) throw new Error("Không thể tải dữ liệu.");
  saveBlob(await r.blob(), name);
}
export function saveBlob(blob: Blob, name: string) {
  const u = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = u;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
}
export function saveJSON(value: unknown, name: string) {
  saveBlob(
    new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
    name,
  );
}
export function uploadPackage(
  form: FormData,
  onProgress: (v: number) => void,
  signal: AbortSignal,
): Promise<any> {
  return new Promise(async (resolve, reject) => {
    try {
      if (!csrf) await initCSRF();
      const xhr = new XMLHttpRequest();
      xhr.open("POST", base + "/api/files/upload");
      xhr.withCredentials = true;
      xhr.setRequestHeader("X-CSRF-Token", csrf);
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable)
          onProgress(Math.round((e.loaded / e.total) * 100));
      };
      xhr.onload = () => {
        let d;
        try {
          d = JSON.parse(xhr.responseText);
        } catch {
          reject(new Error("Phản hồi không hợp lệ."));
          return;
        }
        xhr.status < 300
          ? resolve(d)
          : reject(new Error(d.error || "Tải bản mã lên máy chủ thất bại."));
      };
      xhr.onerror = () => reject(new Error("Lỗi kết nối."));
      xhr.onabort = () =>
        reject(
          new Error(
            "Đã hủy gửi. Kiểm tra mục Tệp của tôi vì máy chủ có thể đã hoàn tất lưu trước khi nhận yêu cầu hủy.",
          ),
        );
      signal.addEventListener("abort", () => xhr.abort(), { once: true });
      if (signal.aborted) {
        reject(new Error("Đã hủy."));
        return;
      }
      xhr.send(form);
    } catch (e) {
      reject(e);
    }
  });
}
