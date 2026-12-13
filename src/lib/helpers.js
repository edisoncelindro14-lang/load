// Konect — Helpers & Product Catalog

export const money = n => `₱${Number(n || 0).toLocaleString("en-PH", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

export function formatDate(date, fmt = "MMM d, yyyy h:mm a") {
  const d = new Date(date);
  if (isNaN(d)) return "";
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const h12 = d.getHours() % 12 || 12;
  const ampm = d.getHours() >= 12 ? "PM" : "AM";
  return fmt
    .replace("MMM", months[d.getMonth()])
    .replace("yyyy", d.getFullYear())
    .replace("d,", `${d.getDate()},`)
    .replace("d", d.getDate())
    .replace("h:mm", `${h12}:${String(d.getMinutes()).padStart(2, "0")}`)
    .replace("a", ampm);
}

// Fallback product catalog (used when DB products table doesn't exist yet)
export const FALLBACK_PRODUCTS = [
  { id: "fl-g50", name: "Globe Load ₱50", category: "load", network: "Globe", price: 52, load_amount: 50, description: "₱50 regular load for Globe" },
  { id: "fl-g100", name: "Globe Load ₱100", category: "load", network: "Globe", price: 102, load_amount: 100, description: "₱100 regular load for Globe" },
  { id: "fl-g300", name: "Globe Load ₱300", category: "load", network: "Globe", price: 302, load_amount: 300, description: "₱300 regular load for Globe" },
  { id: "fl-g500", name: "Globe Load ₱500", category: "load", network: "Globe", price: 502, load_amount: 500, description: "₱500 regular load for Globe" },
  { id: "fl-s50", name: "Smart Load ₱50", category: "load", network: "Smart", price: 52, load_amount: 50, description: "₱50 regular load for Smart" },
  { id: "fl-s100", name: "Smart Load ₱100", category: "load", network: "Smart", price: 102, load_amount: 100, description: "₱100 regular load for Smart" },
  { id: "fl-s300", name: "Smart Load ₱300", category: "load", network: "Smart", price: 302, load_amount: 300, description: "₱300 regular load for Smart" },
  { id: "fl-s500", name: "Smart Load ₱500", category: "load", network: "Smart", price: 502, load_amount: 500, description: "₱500 regular load for Smart" },
  { id: "fl-t50", name: "TM Load ₱50", category: "load", network: "TM", price: 52, load_amount: 50, description: "₱50 regular load for TM" },
  { id: "fl-t100", name: "TM Load ₱100", category: "load", network: "TM", price: 102, load_amount: 100, description: "₱100 regular load for TM" },
  { id: "fl-t300", name: "TM Load ₱300", category: "load", network: "TM", price: 302, load_amount: 300, description: "₱300 regular load for TM" },
  { id: "fl-tn50", name: "TNT Load ₱50", category: "load", network: "TNT", price: 52, load_amount: 50, description: "₱50 regular load for TNT" },
  { id: "fl-tn100", name: "TNT Load ₱100", category: "load", network: "TNT", price: 102, load_amount: 100, description: "₱100 regular load for TNT" },
  { id: "fl-tn300", name: "TNT Load ₱300", category: "load", network: "TNT", price: 302, load_amount: 300, description: "₱300 regular load for TNT" },
  { id: "fl-su50", name: "Sun Load ₱50", category: "load", network: "Sun", price: 52, load_amount: 50, description: "₱50 regular load for Sun" },
  { id: "fl-su100", name: "Sun Load ₱100", category: "load", network: "Sun", price: 102, load_amount: 100, description: "₱100 regular load for Sun" },
  { id: "fl-d50", name: "DITO Load ₱50", category: "load", network: "DITO", price: 52, load_amount: 50, description: "₱50 regular load for DITO" },
  { id: "fl-d100", name: "DITO Load ₱100", category: "load", network: "DITO", price: 102, load_amount: 100, description: "₱100 regular load for DITO" },
  { id: "sim-globe", name: "Globe SIM Card", category: "sim", network: "Globe", price: 40, description: "Brand new Globe SIM card" },
  { id: "sim-smart", name: "Smart SIM Card", category: "sim", network: "Smart", price: 40, description: "Brand new Smart SIM card" },
  { id: "sim-tm", name: "TM SIM Card", category: "sim", network: "TM", price: 40, description: "Brand new TM SIM card" },
  { id: "sim-tnt", name: "TNT SIM Card", category: "sim", network: "TNT", price: 40, description: "Brand new TNT SIM card" },
  { id: "sim-sun", name: "Sun SIM Card", category: "sim", network: "Sun", price: 40, description: "Brand new Sun SIM card" },
  { id: "sim-dito", name: "DITO SIM Card", category: "sim", network: "DITO", price: 50, description: "Brand new DITO SIM card" },
];

export const NETWORKS = ["Globe", "Smart", "TM", "TNT", "Sun", "DITO"];

export const NETWORK_COLORS = {
  Globe: "from-blue-500 to-indigo-600",
  Smart: "from-green-500 to-emerald-600",
  TM: "from-purple-500 to-pink-600",
  TNT: "from-orange-500 to-red-600",
  Sun: "from-yellow-500 to-amber-600",
  DITO: "from-red-500 to-rose-600",
};

// Konect logo shown wherever a product has no image of its own (including newly added products).
export const DEFAULT_PRODUCT_IMAGE = "https://media.base44.com/images/public/6b1c2989db357b74cd66f946/ed4843d23e098e5a0294a7f4df8f6292_Firefly.png";

export const TRANSACTION_TYPES = {
  topup: { label: "Wallet Top-up", color: "bg-emerald-100 text-emerald-700" },
  purchase: { label: "Purchase", color: "bg-blue-100 text-blue-700" },
  refund: { label: "Refund", color: "bg-amber-100 text-amber-700" },
  adjustment: { label: "Wallet Top-up", color: "bg-emerald-100 text-emerald-700" },
  level_bonus: { label: "Level Bonus", color: "bg-purple-100 text-purple-700" },
  referral_bonus: { label: "Referral Bonus", color: "bg-indigo-100 text-indigo-700" },
  withdrawal: { label: "Purchase", color: "bg-blue-100 text-blue-700" },
};

// Wallet balance = sum of completed transactions for a member, EXCLUDING
// `purchase` rows. Purchases paid via PayMongo ("Pay to Konect") are paid
// externally and must NOT deduct from the wallet — only `withdrawal` (wallet
// payments) and top-ups/adjustments affect the balance.
export function calculateWalletBalance(transactions, memberId) {
  return (transactions || [])
    .filter(t => t.member_id === memberId && t.type !== "purchase" && (
      // Wallet payments deduct immediately (while pending/processing too); cancelling refunds them.
      t.type === "withdrawal" ? t.status !== "cancelled" : t.status === "completed"
    ))
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);
}

export function generateReferralCode() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

// --- Zhoppy-style shop helpers ---

// Deterministic pseudo-random based on string id (stable across renders)
function hashId(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function getProductRating(product) {
  const h = hashId(String(product.id || product.name));
  const ratings = [4.4, 4.5, 4.6, 4.7, 4.8, 4.9, 5.0];
  return ratings[h % ratings.length];
}

export function getProductReviewCount(product) {
  const h = hashId(String(product.id || product.name));
  const counts = [190, 260, 320, 350, 410, 430, 580, 620, 740, 890, 1240, 1500];
  return counts[h % counts.length];
}

export function getProductBadge(product) {
  return product.best_seller ? "best_seller" : null;
}

// Categories whose prices the admin can adjust by a flat amount (Admin panel →
// Price Adjustment tab). Saved in system_settings as `price_adjust_<category>`.
export const PRICE_ADJUSTMENT_CATEGORIES = [
  { id: "load", label: "E-Load", description: "All load products" },
  { id: "esim", label: "eSIM", description: "All eSIM products" },
  { id: "sim", label: "SIM Cards", description: "All physical SIM products" },
];

export const priceAdjustmentKey = category => `price_adjust_${category}`;

/** Per-category surcharges from system_settings rows, e.g. { load: 10 }. */
export function getCategoryAdjustments(settings = []) {
  const adjustments = {};
  for (const row of settings || []) {
    const key = String(row?.setting_key || "");
    if (!key.startsWith("price_adjust_")) continue;
    const amount = Number(String(row.setting_value ?? "").replace(/"/g, ""));
    if (Number.isFinite(amount) && amount > 0) adjustments[key.slice("price_adjust_".length)] = amount;
  }
  return adjustments;
}

// Actual price to charge/display once a discount is applied. Only honors the
// explicit `discount_percent` field set via the admin toggle — the
// load_amount/original_price fallbacks in getDiscountPercent() are cosmetic
// badge-only heuristics and must not silently change what's charged.
// `adjustments` is the per-category surcharge map from getCategoryAdjustments().
export function getFinalPrice(product, adjustments = null) {
  const discount = Number(product.discount_percent) || 0;
  const base = discount > 0 && discount < 100
    ? Math.round(Number(product.price || 0) * (1 - discount / 100))
    : Number(product.price || 0);
  const surcharge = Number(adjustments?.[productCategory(product)]) || 0;
  return Math.round(base + (surcharge > 0 ? surcharge : 0));
}

// --- Reseller pricing -------------------------------------------------------
// A reseller's own price tag for a product lives in one system_settings row:
//   setting_key = "reseller_prices_<memberId>", setting_value = JSON { [productId]: price }
// No extra table/migration is needed and the public shop already loads settings.
export function resellerPricesKey(resellerId) {
  return `reseller_prices_${resellerId}`;
}

export function getResellerPrices(settings = [], resellerId) {
  if (!resellerId) return {};
  const row = (settings || []).find(s => s.setting_key === resellerPricesKey(resellerId));
  if (!row?.setting_value) return {};
  try {
    const parsed = JSON.parse(row.setting_value);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

// Price shown in a reseller's own shop link: their price when they set one,
// otherwise the normal shop price.
export function getResellerPrice(product, adjustments, overrides) {
  const own = Number(overrides?.[product?.id]);
  return Number.isFinite(own) && own > 0 ? Math.round(own) : getFinalPrice(product, adjustments);
}

// A reseller can rename, re-photo or hide cards in their OWN shop without
// touching the shared products table. Those edits live in one system_settings row:
//   setting_key = "reseller_shop_<memberId>", setting_value = JSON { [productId]: {...fields} }
export function resellerShopKey(resellerId) {
  return `reseller_shop_${resellerId}`;
}

export function getResellerShopOverrides(settings = [], resellerId) {
  if (!resellerId) return {};
  const row = (settings || []).find(s => s.setting_key === resellerShopKey(resellerId));
  if (!row?.setting_value) return {};
  try {
    const parsed = JSON.parse(row.setting_value);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

// Applies a reseller's card edits to a product list and drops the cards they hid.
export function applyResellerShopOverrides(products = [], overrides = {}) {
  return (products || [])
    .map(p => (overrides[p.id] ? { ...p, ...overrides[p.id] } : p))
    .filter(p => p.is_active !== false);
}

export function getDiscountPercent(product) {
  if (product.discount_percent) return Number(product.discount_percent);
  if (product.load_amount && product.price > product.load_amount) {
    return Math.round((1 - product.load_amount / product.price) * 100);
  }
  if (product.original_price && product.price < product.original_price) {
    return Math.round((1 - product.price / product.original_price) * 100);
  }
  return 0;
}

export const SHOP_CATEGORIES = [
  { id: "load", label: "E-Load", icon: "⚡" },
  { id: "sim", label: "SIM Cards", icon: "📱" },
  { id: "esim", label: "eSIM", icon: "📶" },
];

export function formatOrderNumber(order, index) {
  if (order.order_number) return order.order_number;
  const prefix = order.type === "purchase" ? "LUM" : "GST";
  const num = String(100000 + (index + 1) * 137).padStart(6, "0");
  return `${prefix}-${num.slice(-6)}`;
}


/** joytel_type 9 = JOY SIM recharge: adds a data plan to a JOY SIM card, identified by the serial number printed on it. */
export const isJoytelRecharge = p => !!(p && p.joytel_enabled && Number(p.joytel_type) === 9);
/** JoyTel eSIMs are delivered by email: no mobile number needed. */
export const isJoytelEsim = p => !!(p && p.joytel_enabled && !isJoytelRecharge(p) && Number(p.joytel_type || 3) === 3);
/** Does the customer have to type a mobile number? (e-load, or a JoyTel product that is neither an eSIM nor a recharge) */
export const needsMobile = p => !!p && !isJoytelRecharge(p) && (p.category === "load" || (p.joytel_enabled && !isJoytelEsim(p)));
/** eSIM products are delivered by email: the QR code is sent there after payment. */
export const isEsimProduct = p => productCategory(p) === "esim";
/** What the delivery field carries for one cart line. */
export const deliveryFor = (p, { mobile = "", address = "", serial = "", email = "" } = {}) =>
  isJoytelRecharge(p) ? serial.trim() : needsMobile(p) ? mobile : isEsimProduct(p) ? email.trim() : address;
/** Shop category for a product: JoyTel recharges are load products, never SIM/eSIM. */
export const productCategory = p => (isJoytelRecharge(p) ? "load" : p?.category || "");
/** Short JoyTel type label for product cards (SIM, eSIM or Load). */
export const joytelBadgeLabel = p => (isJoytelRecharge(p) ? "Load" : Number(p?.joytel_type) === 1 ? "SIM" : "eSIM");
/** Long JoyTel type name for product details (Physical SIM, eSIM or Load). */
export const joytelTypeName = p => (isJoytelRecharge(p) ? "Load" : Number(p?.joytel_type) === 1 ? "Physical SIM" : "eSIM");
/** Network label shown in the shop: JoyTel products are branded as Konect. */
export const networkLabel = n => (n === "JoyTel" ? "Konect" : n);
/** Customer-facing copy: the supplier name JoyTel is shown as Konect. */
export const brandText = s => String(s ?? "").replace(/joytel/gi, "Konect");
