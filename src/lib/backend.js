// Whether the configured Supabase project can be reached.
// vite.config.js resolves the project host once for the dev server and sets
// VITE_BASE44_BACKEND_AVAILABLE; production builds always get `true`, so the app
// talks to Supabase as usual.
export const backendAvailable = import.meta.env.VITE_BASE44_BACKEND_AVAILABLE !== "false";
