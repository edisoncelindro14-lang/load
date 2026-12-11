import React, { useEffect, useMemo, useState } from "react";
import { Store, Copy, Search, Tag, ExternalLink } from "lucide-react";
import toast from "react-hot-toast";
import { useTable, useCurrentMember, updateRecord, createRecord } from "../lib/useData";
import { money, FALLBACK_PRODUCTS, getCategoryAdjustments, getFinalPrice, getResellerPrices, resellerPricesKey } from "../lib/helpers";
import { Button, Input } from "./ui";

// Reseller's own shop: a public link that carries their username, plus the
// price tag they charge on it (saved per product in system_settings).
export default function ResellerShopTab() {
  const { data: members = [] } = useTable("members");
  const { data: products = [], isLoading } = useTable("products");
  const { data: settings = [], refetch: refetchSettings } = useTable("system_settings");
  const { currentMember } = useCurrentMember(members);

  const savedPrices = useMemo(() => getResellerPrices(settings, currentMember?.id), [settings, currentMember?.id]);
  const savedKey = JSON.stringify(savedPrices);
  const [prices, setPrices] = useState({});
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => { setPrices(savedPrices); }, [savedKey]);

  const adjustments = getCategoryAdjustments(settings);
  const shopLink = currentMember?.username ? `${window.location.origin}/Shop/${currentMember.username}` : "";

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    // The shop falls back to the built-in catalog when the products table is empty.
    const source = (products || []).length > 0 ? products : FALLBACK_PRODUCTS;
    return source
      .filter(p => p.is_active !== false)
      .filter(p => !q || String(p.name || "").toLowerCase().includes(q))
      .sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
  }, [products, search]);

  const customCount = Object.keys(prices).length;

  function setPrice(id, value) {
    setPrices(prev => {
      const next = { ...prev };
      if (value === "" || Number(value) <= 0) delete next[id];
      else next[id] = Number(value);
      return next;
    });
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shopLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast.success("Shop link copied");
    } catch {
      toast.error("Copy failed — select the link and copy it manually");
    }
  }

  async function savePrices() {
    if (!currentMember) return;
    setSaving(true);
    try {
      const key = resellerPricesKey(currentMember.id);
      const value = JSON.stringify(prices);
      const existing = settings.find(s => s.setting_key === key);
      if (existing) await updateRecord("system_settings", existing.id, { setting_value: value });
      else await createRecord("system_settings", { setting_key: key, setting_value: value });
      toast.success("Your prices are saved");
      refetchSettings();
    } catch (err) {
      toast.error("Failed to save prices: " + (err?.message || "Unknown error"));
    }
    setSaving(false);
  }

  if (!currentMember) return null;

  return (
    <div className="space-y-6">
      {/* Shop link */}
      <div className="bg-white rounded-3xl shadow-lg border border-gray-100 p-6">
        <h2 className="text-lg font-bold text-gray-900 mb-1 flex items-center gap-2">
          <Store className="w-5 h-5 text-emerald-500" /> My Shop Link
        </h2>
        <p className="text-sm text-gray-500 mb-4">
          Share this link with your customers. It shows the shop with your own price tags.
        </p>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            readOnly
            value={shopLink}
            onFocus={e => e.target.select()}
            className="flex-1 h-11 px-4 rounded-xl border border-gray-200 bg-gray-50 text-sm text-gray-800 font-medium outline-none"
          />
          <div className="flex gap-2">
            <Button onClick={copyLink} className="bg-emerald-600 hover:bg-emerald-700 text-white h-11">
              {copied ? <><Copy className="w-4 h-4 mr-1" /> Copied</> : <><Copy className="w-4 h-4 mr-1" /> Copy Link</>}
            </Button>
            <a href={shopLink} target="_blank" rel="noreferrer">
              <Button variant="outline" className="border-gray-300 h-11">
                <ExternalLink className="w-4 h-4 mr-1" /> Open
              </Button>
            </a>
          </div>
        </div>
      </div>

      {/* Price tags */}
      <div className="bg-white rounded-3xl shadow-lg border border-gray-100 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <Tag className="w-5 h-5 text-amber-500" /> My Price Tags
            </h2>
            <p className="text-sm text-gray-500">
              {customCount > 0 ? `${customCount} product${customCount > 1 ? "s" : ""} with your own price.` : "Leave a field empty to use the regular shop price."}
            </p>
          </div>
          <Button onClick={savePrices} disabled={saving} className="bg-gradient-to-r from-amber-500 to-orange-600 text-white">
            {saving ? "Saving…" : "Save Prices"}
          </Button>
        </div>

        <div className="relative mb-3">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search products…"
            className="pl-9"
          />
        </div>

        {isLoading ? (
          <p className="text-sm text-gray-500 py-6 text-center">Loading products…</p>
        ) : rows.length === 0 ? (
          <p className="text-sm text-gray-500 py-6 text-center">No products found.</p>
        ) : (
          <div className="divide-y divide-gray-100 max-h-[28rem] overflow-y-auto pr-1">
            {rows.map(p => {
              const base = getFinalPrice(p, adjustments);
              return (
                <div key={p.id} className="flex items-center gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-gray-900 truncate">{p.name}</p>
                    <p className="text-xs text-gray-500">Shop price: {money(base)}</p>
                  </div>
                  <div className="w-28">
                    <Input
                      type="number"
                      min="1"
                      inputMode="decimal"
                      value={prices[p.id] ?? ""}
                      onChange={e => setPrice(p.id, e.target.value)}
                      placeholder={String(base)}
                      className="text-right"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
