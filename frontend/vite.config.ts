import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [react()],
    server: {
      port: 5173,
      strictPort: true,
      ...(env.CLIENT_TLS_CERT && env.CLIENT_TLS_KEY
        ? {
            https: {
              cert: fs.readFileSync(env.CLIENT_TLS_CERT),
              key: fs.readFileSync(env.CLIENT_TLS_KEY),
            },
          }
        : {}),
      proxy: env.VITE_API_URL
        ? undefined
        : { "/api": { target: "http://127.0.0.1:5000", changeOrigin: false } },
    },
    preview: { port: 5173, strictPort: true },
    build: { chunkSizeWarningLimit: 650 },
  };
});
