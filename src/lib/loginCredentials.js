// Device-local storage for saved login credentials.
//
// Kept in its own module with a stable storage key and data shape so the
// login persistence behaviour survives edits/merges of the login UI in other
// branches: Login.jsx only calls these helpers, and this file owns the format.
// Storage is per-device (localStorage), never synced to the server.

const STORAGE_KEY = "konect_saved_logins_v1";
const MAX_SAVED_LOGINS = 10;

function readAll() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(e => e && typeof e.username === "string" && typeof e.password === "string");
  } catch {
    return [];
  }
}

function writeAll(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Storage full or unavailable (private mode) — login still works.
  }
}

/** All saved credentials on this device, most recently used first. */
export function getSavedLogins() {
  return readAll()
    .slice()
    .sort((a, b) => (b.lastUsedAt || 0) - (a.lastUsedAt || 0));
}

/** The credential used last on this device, or null. */
export function getLastUsedLogin() {
  return getSavedLogins()[0] || null;
}

/** Remember a successful login, moving it to the front of the saved list. */
export function saveLogin(username, password) {
  const name = String(username || "").trim();
  if (!name || !password) return;
  const others = readAll().filter(e => e.username.toLowerCase() !== name.toLowerCase());
  writeAll([{ username: name, password, lastUsedAt: Date.now() }, ...others].slice(0, MAX_SAVED_LOGINS));
}

/** Forget one saved credential on this device. */
export function removeSavedLogin(username) {
  const name = String(username || "").toLowerCase();
  writeAll(readAll().filter(e => e.username.toLowerCase() !== name));
}
