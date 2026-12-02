import React, { lazy, Suspense } from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route, Navigate, Link } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { VaultProvider, useVault } from "./contexts/VaultContext";
import { Loading, Empty } from "./components/UI";
import AppLayout from "./layouts/AppLayout";
import Landing from "./pages/Landing";
import Auth from "./pages/Auth";
const Overview = lazy(() => import("./pages/Overview"));
const Upload = lazy(() => import("./pages/Upload"));
const Files = lazy(() => import("./pages/Files"));
const Keys = lazy(() => import("./pages/Keys"));
const Lab = lazy(() => import("./pages/Lab"));
const Audit = lazy(() => import("./pages/Audit"));
const Analytics = lazy(() => import("./pages/Analytics"));
const ArchitecturePage = lazy(() => import("./pages/ArchitecturePage"));
const Settings = lazy(() => import("./pages/Settings"));
const Help = lazy(() => import("./pages/Help"));
import "./styles.css";
import "./vietnamese.css";
const qc = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 15000, refetchOnWindowFocus: false },
  },
});
function Protected() {
  const { user, loading } = useVault();
  if (loading) return <Loading />;
  return user ? <AppLayout /> : <Navigate to="/login" replace />;
}
function App() {
  return (
    <QueryClientProvider client={qc}>
      <VaultProvider>
        <BrowserRouter>
          <Suspense fallback={<Loading />}>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/login" element={<Auth />} />
              <Route path="/register" element={<Auth register />} />
              <Route path="/app" element={<Protected />}>
                <Route index element={<Navigate to="overview" replace />} />
                <Route path="overview" element={<Overview />} />
                <Route path="upload" element={<Upload />} />
                <Route path="files" element={<Files />} />
                <Route path="received" element={<Files scope="received" />} />
                <Route path="sent" element={<Files scope="sent" />} />
                <Route path="keys" element={<Keys />} />
                <Route path="lab" element={<Lab />} />
                <Route path="audit" element={<Audit />} />
                <Route path="analytics" element={<Analytics />} />
                <Route path="architecture" element={<ArchitecturePage />} />
                <Route path="settings" element={<Settings />} />
                <Route path="help" element={<Help />} />
              </Route>
              <Route
                path="*"
                element={
                  <Empty
                    title="Không tìm thấy trang"
                    text="Quay về trang chủ hoặc không gian làm việc của bạn."
                  >
                    <Link className="btn" to="/">
                      Về trang chủ
                    </Link>
                  </Empty>
                }
              />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </VaultProvider>
    </QueryClientProvider>
  );
}
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
