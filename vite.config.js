import { defineConfig } from "vite";
import { lookup } from "node:dns/promises";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { apiMiddleware } from "./vite-api-plugin.js";

// A dev server may be handed a Supabase project that no longer exists (a stale or
// placeholder URL). Requests to such a host can never succeed and only fill the
// browser console with failed-request noise, so the client asks the bundled
// catalogue instead. Production builds are never probed: they always talk to
// Supabase. Only a dev server whose configured project host does not resolve
// falls back.
async function supabaseReachable() {
  const raw = process.env.VITE_SUPABASE_URL || "";
  let host = "";
  try {
    host = new URL(raw).hostname;
  } catch {
    return false;
  }
  if (!host || host === "placeholder.supabase.co") return false;
  try {
    await lookup(host);
    return true;
  } catch {
    return false;
  }
}

export default defineConfig(async ({ command }) => {
  // Vite loads VITE_* variables from process.env after this function returns, so
  // the probe result reaches import.meta.env in the client bundle.
  process.env.VITE_BASE44_BACKEND_AVAILABLE =
    command === "serve" && !(await supabaseReachable()) ? "false" : "true";

  return {
    plugins: [react(), tailwindcss(), apiMiddleware()],
    server: {
      host: true,
      allowedHosts: true,
      port: 5173,
      strictPort: true,
    },
  };
});
