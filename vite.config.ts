import { headers } from "./headers.ts";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  plugins: [react(), tailwind()],
  preview: { headers },
  server: {
    headers: {
      ...headers,
      "Content-Security-Policy":
        headers["Content-Security-Policy"] +
        "; script-src 'self' 'unsafe-inline'",
    },
    proxy: { "/api/": "http://127.0.0.1:3100" },
    fs: { deny: ["**/.local/**", "**/.env*", "**/.git/**", "**/*.{crt,pem}"] },
  },
});
