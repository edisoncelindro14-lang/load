// Reseller-only product edits.
//
// A reseller's edits must stay private: they may never change the shared
// `products` catalogue, otherwise saving one card would rewrite the product for
// every other reseller, for the admins and for the public shop. So a reseller
// session writes nothing to Supabase here — edits, removals and new products are
// kept in this browser under a key per member id, and merged back only into that
// reseller's own product views. Admins and super_admins keep editing the shared
// catalogue directly (they pass no scope).

const STORE_PREFIX = "omnix_reseller_products:";

const emptyStore = () => ({ patches: {}, hidden: [], created: [] });

export const isResellerMember = member => member?.role === "reseller";

function readStore(memberId) {
  if (!memberId) return emptyStore();
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_PREFIX + memberId) || "{}");
    return {
      patches: raw.patches && typeof raw.patches === "object" ? raw.patches : {},
      hidden: Array.isArray(raw.hidden) ? raw.hidden : [],
      created: Array.isArray(raw.created) ? raw.created : [],
    };
  } catch {
    return emptyStore();
  }
}

function writeStore(memberId, store) {
  if (!memberId) return;
  try {
    localStorage.setItem(STORE_PREFIX + memberId, JSON.stringify(store));
  } catch {
    // Storage full or blocked: the edit simply stays in this session's state.
  }
}

/** Remember a reseller's changes to a shared product (merged over the server row). */
export function saveResellerPatch(memberId, productId, patch) {
  const store = readStore(memberId);
  const key = String(productId);
  store.patches[key] = { ...(store.patches[key] || {}), ...patch };
  writeStore(memberId, store);
  return store.patches[key];
}

/** Add a product that exists only in this reseller's own shop. */
export function addResellerProduct(memberId, product) {
  const store = readStore(memberId);
  const record = {
    ...product,
    id: `local-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
    created_at: new Date().toISOString(),
    sort_order: null,
    local_only: true,
  };
  store.created = [...store.created, record];
  writeStore(memberId, store);
  return record;
}

/** Remove a product from this reseller's shop only — the shared row is untouched. */
export function hideResellerProduct(memberId, productId) {
  const store = readStore(memberId);
  const key = String(productId);
  store.created = store.created.filter(p => String(p.id) !== key);
  if (!store.hidden.includes(key)) store.hidden = [...store.hidden, key];
  writeStore(memberId, store);
}

/** Does a locally created product match the filters the server would have applied? */
function matchesFilters(p, { category = "all", network = "all", query = "", activeOnly = true }) {
  if (activeOnly && p.is_active === false) return false;
  if (category && category !== "all" && p.category !== category) return false;
  if (network && network !== "all" && p.network !== network) return false;
  const term = String(query || "").trim().toLowerCase();
  if (!term) return true;
  return [p.name, p.description, p.network].some(v => String(v || "").toLowerCase().includes(term));
}

/** A product this reseller created themselves, by id (used by the detail page). */
export function findResellerProduct(memberId, productId) {
  if (!memberId || !productId) return null;
  return readStore(memberId).created.find(p => String(p.id) === String(productId)) || null;
}

/** Merge one server product with this reseller's saved changes (no filtering). */
export function applyResellerPatch(product, memberId) {
  if (!product || !memberId) return product;
  const patch = readStore(memberId).patches[String(product.id)];
  return patch ? { ...product, ...patch } : product;
}

/**
 * Apply a reseller's private view to a page of products.
 * Returns the merged rows plus how many were added / removed, so callers can keep
 * their totals honest. Products created locally are only appended on the first
 * page, otherwise they would repeat on every page.
 */
export function applyResellerView(products, memberId, filters = {}, { includeCreated = true } = {}) {
  const list = products || [];
  if (!memberId) return { rows: list, added: 0, removed: 0 };
  const { patches, hidden, created } = readStore(memberId);
  const visible = list.filter(p => !hidden.includes(String(p.id)));
  const rows = visible.map(p => (patches[String(p.id)] ? { ...p, ...patches[String(p.id)] } : p));
  const removed = list.length - visible.length;
  if (!includeCreated || created.length === 0) return { rows, added: 0, removed };
  const existing = new Set(rows.map(p => String(p.id)));
  const extra = created.filter(p => !existing.has(String(p.id)) && matchesFilters(p, filters));
  return { rows: [...rows, ...extra], added: extra.length, removed };
}
