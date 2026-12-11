// Remembers the reseller whose shop link a visitor came through, so the
// attribution survives login/registration and keeps applying to their shop.
const KEY = "kabaro_reseller_ref";

export function saveResellerRef(username) {
  if (!username) return;
  try { localStorage.setItem(KEY, String(username)); } catch {}
}

export function getResellerRef() {
  try { return localStorage.getItem(KEY) || ""; } catch { return ""; }
}

export function clearResellerRef() {
  try { localStorage.removeItem(KEY); } catch {}
}
