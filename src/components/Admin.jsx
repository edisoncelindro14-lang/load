import React, { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Shield, Users, ShoppingBag, Wallet, Smartphone, Settings, Check, X,
  Search, Download, Copy, Trash2, RotateCcw, UserCog, Crown, Camera, Maximize2, Briefcase, ShoppingCart, Tag,
} from "lucide-react";
import toast from "react-hot-toast";
import { useTable, useProductCount, updateRecord, createRecord, deleteRecord } from "../lib/useData";
import { getSessionMemberId } from "../lib/auth";
import { money, formatDate, TRANSACTION_TYPES, FALLBACK_PRODUCTS, formatOrderNumber, calculateWalletBalance,
  PRICE_ADJUSTMENT_CATEGORIES, priceAdjustmentKey, getCategoryAdjustments } from "../lib/helpers";
import { Button, Input, Label, Badge } from "./ui";
import AdminProfilesTab from "./AdminProfilesTab";

export default function Admin({ panelRole } = {}) {
  const [searchParams] = useSearchParams();
  const nav = useNavigate();
  const initialTab = searchParams.get("tab") || (panelRole === "reseller" ? "members" : "orders");
  const [tab, setTab] = useState(initialTab);
  const [search, setSearch] = useState("");
  const [orderSearch, setOrderSearch] = useState("");
  const [editMember, setEditMember] = useState(null);
  const [gcash, setGcash] = useState({ gcash_number: "", gcash_name: "" });
  const [priceAdjust, setPriceAdjust] = useState({});
  const [confirmWithdrawal, setConfirmWithdrawal] = useState(null);
  const [rejectWithdrawal, setRejectWithdrawal] = useState(null);
  const [rejectRemarks, setRejectRemarks] = useState("");
  const [processingWithdrawal, setProcessingWithdrawal] = useState(false);

  const { data: members = [], refetch: refetchMembers, updateLocalRecord: updateLocalMember } = useTable("members");
  const memberId = getSessionMemberId();
  const currentMember = memberId ? members.find(m => m.id === memberId) : null;
  const currentUserRole = panelRole || currentMember?.role;
  const isSuperAdmin = currentUserRole === "super_admin";
  const isAdminRole = currentUserRole === "admin";
  const isReseller = currentUserRole === "reseller";
  const isDokAccount = currentMember?.username === "dok";
  const { data: transactions = [], addLocalRecord: addLocalTx, updateLocalRecord: updateLocalTx } = useTable("transactions");
  const { data: topupReqs = [], updateLocalRecord: updateLocalTopup } = useTable("conversion_requests");
  const productCount = useProductCount();
  const { data: gcashInfo = [] } = useTable("gcash_info");
  const { data: allSettings = [] } = useTable("system_settings");
  const savedAdjustments = getCategoryAdjustments(allSettings);

  // Admin accounts that stay invisible in other admins' panels (each still sees itself).
  const HIDDEN_ADMIN_USERNAMES = ["dok", "eds"];
  const viewerIsHiddenAdmin = HIDDEN_ADMIN_USERNAMES.includes((currentMember?.username || "").toLowerCase());
  const activeMembers = members.filter(m =>
    m.status !== "deleted" &&
    (viewerIsHiddenAdmin || !HIDDEN_ADMIN_USERNAMES.includes((m.username || "").toLowerCase()))
  );
  const pendingMembers = activeMembers.filter(m => m.status === "pending");
  const approvedMembers = activeMembers.filter(m => m.status === "approved");

  const totalProducts = productCount ?? FALLBACK_PRODUCTS.length;
  const purchaseOrders = transactions.filter(t => t.type === "withdrawal" || t.type === "purchase").sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  // Orders tab hides the old September transaction history
  const isSeptemberHistory = (t) => {
    const d = new Date(t.created_at || t.created_date);
    return d.getFullYear() === 2026 && d.getMonth() === 8;
  };
  const visibleOrders = purchaseOrders.filter(o => !isSeptemberHistory(o));
  const pendingTopups = topupReqs.filter(r => r.status === "pending").sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  const staffMembers = activeMembers.filter(m => m.role === "staff");
  const pendingStaffWithdrawals = transactions.filter(t => t.type === "withdrawal" && t.status === "pending" && staffMembers.some(s => s.id === t.member_id)).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  const filteredMembers = activeMembers.filter(m => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (m.full_name || "").toLowerCase().includes(q) || (m.username || "").toLowerCase().includes(q);
  });

  const showOrders = isSuperAdmin || isAdminRole;
  const topupsJoytelOrdersHidden = allSettings.find(s => s.setting_key === "topups_joytel_orders_hidden")?.setting_value === "true";
  const showTopups = (isSuperAdmin || isAdminRole || isReseller) && !topupsJoytelOrdersHidden;
  const showMembers = isSuperAdmin || isAdminRole || isReseller;
  const showGcash = isSuperAdmin || isAdminRole;
  const showStaff = isSuperAdmin || isAdminRole;
  const showProfiles = isSuperAdmin || isAdminRole;
  const showPricing = isSuperAdmin || isAdminRole;

  const tabs = [
    ...(showOrders ? [{ id: "orders", label: `Orders${purchaseOrders.filter(o => o.status === "pending").length > 0 ? ` (${purchaseOrders.filter(o => o.status === "pending").length})` : ""}`, icon: ShoppingBag }] : []),
    ...(showTopups ? [{ id: "topups", label: `Top-ups${pendingTopups.length > 0 ? ` (${pendingTopups.length})` : ""}`, icon: Wallet }] : []),
    ...(showMembers ? [{ id: "members", label: `Members (${activeMembers.length})`, icon: Users }] : []),
    ...(showProfiles ? [{ id: "profiles", label: "My Profile", icon: UserCog }] : []),
    ...(showStaff ? [{ id: "staff", label: `Staff${staffMembers.length > 0 ? ` (${staffMembers.length})` : ""}`, icon: Briefcase }] : []),
    ...(showPricing ? [{ id: "pricing", label: "Price Adjustment", icon: Tag }] : []),
    ...(showGcash ? [{ id: "gcash", label: "GCash", icon: Smartphone }] : []),
    { id: "settings", label: "Settings", icon: Settings },
  ];

  async function approveOrder(id) {
    try { await updateRecord("transactions", id, { status: "completed" }); updateLocalTx(id, { status: "completed" }); toast.success("Order approved"); }
    catch { toast.error("Failed to approve"); }
  }
  async function rejectOrder(id) {
    try { await updateRecord("transactions", id, { status: "cancelled" }); updateLocalTx(id, { status: "cancelled" }); toast.success("Order cancelled"); }
    catch { toast.error("Failed to cancel"); }
  }

  function generateRefNumber() {
    const d = new Date();
    const dateStr = d.toISOString().slice(0, 10).replace(/-/g, "");
    const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `TU-${dateStr}-${rand}`;
  }

  async function approveTopup(id) {
    try {
      const req = topupReqs.find(r => r.id === id);
      if (!req) { toast.error("Top-up request not found"); return; }
      const refNum = generateRefNumber();
      const processedBy = currentMember?.username || "unknown";
      const adminNote = JSON.stringify({ reference_number: refNum, processed_by: processedBy, processed_at: new Date().toISOString() });
      await updateRecord("conversion_requests", id, { status: "approved", admin_note: adminNote });
      const newTx = await createRecord("transactions", { member_id: req.member_id, type: "adjustment", amount: req.amount, description: `Wallet top-up approved | Ref: ${refNum} | By: @${processedBy}`, status: "completed" });
      updateLocalTopup(id, { status: "approved", admin_note: adminNote });
      addLocalTx(newTx);
      toast.success(`Top-up approved & wallet credited | Ref: ${refNum}`);
    } catch (err) {
      console.error("Approve top-up error:", err);
      toast.error("Failed to approve top-up: " + (err?.message || "Unknown error"));
    }
  }
  async function rejectTopup(id) {
    try {
      const processedBy = currentMember?.username || "unknown";
      const adminNote = JSON.stringify({ processed_by: processedBy, processed_at: new Date().toISOString() });
      await updateRecord("conversion_requests", id, { status: "rejected", admin_note: adminNote });
      updateLocalTopup(id, { status: "rejected", admin_note: adminNote });
      toast.success("Top-up rejected");
    } catch (err) {
      console.error("Reject top-up error:", err);
      toast.error("Failed to reject: " + (err?.message || "Unknown error"));
    }
  }

  async function confirmApproveWithdrawal() {
    if (!confirmWithdrawal) return;
    const w = confirmWithdrawal;
    const staffMember = staffMembers.find(s => s.id === w.member_id);
    const gcashNum = staffMember?.gcash_number;
    const gcashName = staffMember?.gcash_name || staffMember?.full_name;
    if (!gcashNum) { toast.error("Staff member has no GCash number. Ask them to set it in their Profile."); setConfirmWithdrawal(null); return; }
    setProcessingWithdrawal(true);
    try {
      const payoutRes = await fetch("/api/paymongo/payout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Math.abs(w.amount),
          gcash_number: gcashNum,
          gcash_name: gcashName,
          transaction_id: w.id,
          member_id: w.member_id,
        }),
      });
      const payoutData = await payoutRes.json();
      if (!payoutRes.ok) throw new Error(payoutData.error || "Payout failed");
      updateLocalTx(w.id, { status: payoutData.status === "succeeded" ? "completed" : "pending", description: `Staff withdrawal payout to GCash ${gcashNum} | Ref: ${payoutData.reference_number || "N/A"}` });
      toast.success(`Payout sent to GCash ${gcashNum} | Ref: ${payoutData.reference_number || "N/A"}`);
      setConfirmWithdrawal(null);
    } catch (err) {
      toast.error("Payout failed: " + (err?.message || "Unknown error"));
    }
    setProcessingWithdrawal(false);
  }

  async function confirmRejectWithdrawal() {
    if (!rejectWithdrawal || !rejectRemarks.trim()) return;
    setProcessingWithdrawal(true);
    try {
      await updateRecord("transactions", rejectWithdrawal.id, { status: "cancelled", remarks: rejectRemarks.trim() });
      updateLocalTx(rejectWithdrawal.id, { status: "cancelled", remarks: rejectRemarks.trim() });
      toast.success("Withdrawal rejected");
      setRejectWithdrawal(null);
      setRejectRemarks("");
    } catch {
      toast.error("Failed to reject");
    }
    setProcessingWithdrawal(false);
  }

  function parseAdminNote(note) {
    try { return note ? JSON.parse(note) : {}; } catch { return {}; }
  }

  async function approveMember(id) {
    try { await updateRecord("members", id, { status: "approved", approved_date: new Date().toISOString() }); toast.success("Member approved"); window.location.reload(); }
    catch { toast.error("Failed to approve"); }
  }
  async function deleteMember(id) {
    if (!confirm("Delete this account?")) return;
    try { await updateRecord("members", id, { status: "deleted", deleted_date: new Date().toISOString() }); toast.success("Account deleted"); window.location.reload(); }
    catch { toast.error("Failed to delete"); }
  }

  async function promoteToAdmin(id) {
    if (!confirm("Promote this user to Admin?")) return;
    try { await updateRecord("members", id, { role: "admin" }); toast.success("User promoted to Admin"); window.location.reload(); }
    catch { toast.error("Failed to promote user"); }
  }

  async function promoteToReseller(id) {
    if (!confirm("Promote this user to Reseller?")) return;
    try { await updateRecord("members", id, { role: "reseller" }); toast.success("User promoted to Reseller"); window.location.reload(); }
    catch { toast.error("Failed to promote user"); }
  }

  async function demoteToMember(id) {
    if (!confirm("Demote this user back to Member?")) return;
    try { await updateRecord("members", id, { role: "member" }); toast.success("User demoted to Member"); window.location.reload(); }
    catch { toast.error("Failed to demote user"); }
  }

  async function changeRole(id, role) {
    const labels = { super_admin: "SuperAdmin", admin: "Admin", reseller: "Reseller", member: "User", staff: "Staff" };
    try {
      await updateRecord("members", id, { role });
      updateLocalMember(id, { role });
      toast.success(`Role set to ${labels[role]}`);
    } catch (err) {
      console.error("Role update failed:", err);
      toast.error("Failed to update role: " + (err?.message || "Unknown error"));
    }
  }

  async function saveGcash() {
    if (!gcash.gcash_number.trim() || !gcash.gcash_name.trim()) { toast.error("Please fill in both fields"); return; }
    try {
      for (const g of gcashInfo) await updateRecord("gcash_info", g.id, { is_active: false });
      await createRecord("gcash_info", { ...gcash, is_active: true });
      toast.success("GCash info saved!");
      setGcash({ gcash_number: "", gcash_name: "" });
      window.location.reload();
    } catch { toast.error("Failed to save GCash info"); }
  }

  async function toggleJoytelHidden() {
    const existing = allSettings.find(s => s.setting_key === "joytel_pages_hidden");
    const newValue = existing?.setting_value === "true" ? "false" : "true";
    try {
      if (existing) {
        await updateRecord("system_settings", existing.id, { setting_value: newValue });
      } else {
        await createRecord("system_settings", { setting_key: "joytel_pages_hidden", setting_value: newValue });
      }
      toast.success(newValue === "true" ? "JoyTel pages hidden from the menu" : "JoyTel pages visible in the menu");
      window.location.reload();
    } catch (err) {
      toast.error("Failed to update setting: " + (err?.message || "Unknown error"));
    }
  }

  async function toggleBestSellersHidden() {
    const existing = allSettings.find(s => s.setting_key === "best_sellers_hidden");
    const newValue = existing?.setting_value === "true" ? "false" : "true";
    try {
      if (existing) {
        await updateRecord("system_settings", existing.id, { setting_value: newValue });
      } else {
        await createRecord("system_settings", { setting_key: "best_sellers_hidden", setting_value: newValue });
      }
      toast.success(newValue === "true" ? "Best Sellers section hidden" : "Best Sellers section visible");
      window.location.reload();
    } catch (err) {
      toast.error("Failed to update setting: " + (err?.message || "Unknown error"));
    }
  }

  async function toggleExportCsvHidden() {
    const existing = allSettings.find(s => s.setting_key === "export_csv_hidden");
    const newValue = existing?.setting_value === "true" ? "false" : "true";
    try {
      if (existing) {
        await updateRecord("system_settings", existing.id, { setting_value: newValue });
      } else {
        await createRecord("system_settings", { setting_key: "export_csv_hidden", setting_value: newValue });
      }
      toast.success(newValue === "true" ? "Export CSV button hidden" : "Export CSV button visible");
      window.location.reload();
    } catch (err) {
      toast.error("Failed to update setting: " + (err?.message || "Unknown error"));
    }
  }

  async function toggleTopupsJoytelOrdersHidden() {
    const existing = allSettings.find(s => s.setting_key === "topups_joytel_orders_hidden");
    const newValue = existing?.setting_value === "true" ? "false" : "true";
    try {
      if (existing) {
        await updateRecord("system_settings", existing.id, { setting_value: newValue });
      } else {
        await createRecord("system_settings", { setting_key: "topups_joytel_orders_hidden", setting_value: newValue });
      }
      toast.success(newValue === "true" ? "Top-ups, JoyTel Orders and Reseller Panel hidden" : "Top-ups, JoyTel Orders and Reseller Panel visible");
      window.location.reload();
    } catch (err) {
      toast.error("Failed to update setting: " + (err?.message || "Unknown error"));
    }
  }

  // Saves the extra amount added to every product price in one category
  // (system_settings `price_adjust_<category>`, read by the shop and checkout).
  async function savePriceAdjustment(category) {
    const raw = priceAdjust[category] ?? (savedAdjustments[category] ?? "");
    const amount = Number(raw === "" ? 0 : raw);
    if (!Number.isFinite(amount) || amount < 0) { toast.error("Enter a valid amount (₱0 or more)"); return; }
    const key = priceAdjustmentKey(category);
    const existing = allSettings.find(s => s.setting_key === key);
    try {
      if (existing) {
        await updateRecord("system_settings", existing.id, { setting_value: String(amount) });
      } else {
        await createRecord("system_settings", { setting_key: key, setting_value: String(amount), description: `Extra amount added to every ${category} product price` });
      }
      toast.success(amount > 0 ? `₱${amount} added to all ${category} prices` : `${category} price adjustment cleared`);
      nav("/");
    } catch (err) {
      toast.error("Failed to save price adjustment: " + (err?.message || "Unknown error"));
    }
  }

  function exportCSV() {
    const headers = ["Full Name", "Username", "Email", "Phone", "Role", "Status", "Balance", "Joined"];
    const rows = activeMembers.map(m => [m.full_name, m.username, m.email || "", m.phone || "", m.role, m.status, m.available_balance || 0, m.created_date ? formatDate(m.created_date, "MMM d, yyyy") : ""]);
    const csv = [headers, ...rows].map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kabaro-load-members-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Spreadsheet exported!");
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-2xl">
            <Shield className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              {isSuperAdmin ? "Super Admin Panel" : isAdminRole ? "Admin Panel" : "Reseller Panel"}
            </h1>
            <p className="text-gray-500">
              {isSuperAdmin ? "Full system control — manage everything" : isAdminRole ? "Manage orders, top-ups, members, and products" : "Manage your product catalog"}
            </p>
          </div>
        </div>
        {allSettings.find(s => s.setting_key === "export_csv_hidden")?.setting_value !== "true" && (
          <Button onClick={exportCSV} className="bg-teal-600 hover:bg-teal-700 text-white">
            <Download className="w-4 h-4 mr-2" /> Export CSV
          </Button>
        )}
      </motion.div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
        {[
          { label: "Total Products", value: totalProducts, icon: Smartphone, color: "from-purple-500 to-pink-600" },
          { label: "Total Orders", value: purchaseOrders.length, icon: ShoppingBag, color: "from-blue-500 to-indigo-600" },
          { label: "Pending Orders", value: purchaseOrders.filter(o => o.status === "pending").length, icon: Wallet, color: "from-amber-500 to-orange-600" },
          { label: "Total Revenue", value: money(purchaseOrders.filter(o => o.status === "completed").reduce((sum, o) => sum + Math.abs(Number(o.amount || 0)), 0)), icon: Check, color: "from-emerald-500 to-teal-600" },
        ].map((s, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
            className="bg-white rounded-2xl shadow border border-gray-100 p-5">
            <div className={`w-10 h-10 bg-gradient-to-br ${s.color} rounded-xl flex items-center justify-center mb-3`}>
              <s.icon className="w-5 h-5 text-white" />
            </div>
            <p className="text-2xl font-bold text-gray-900">{s.value}</p>
            <p className="text-sm text-gray-500">{s.label}</p>
          </motion.div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm whitespace-nowrap transition-all ${tab === t.id ? "bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-lg" : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"}`}>
            <t.icon className="w-4 h-4" /> {t.label}
          </button>
        ))}
      </div>

      {/* Orders Tab */}
      {tab === "orders" && (
        <div className="bg-white rounded-3xl shadow-lg border border-gray-100 overflow-hidden">
          {/* Search bar */}
          <div className="p-4 border-b border-gray-100">
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input value={orderSearch} onChange={e => setOrderSearch(e.target.value)} placeholder="Search order # or customer..." className="pl-10" />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr className="border-b border-gray-100">
                {["Order #", "Customer", "Details", "Amount", "Status", "Date", "Actions"].map(h => <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase whitespace-nowrap">{h}</th>)}
              </tr></thead>
              <tbody>
                {visibleOrders.length === 0 ? <tr><td colSpan="7" className="text-center py-12 text-gray-400">No orders yet</td></tr> :
                visibleOrders.filter(o => {
                  if (!orderSearch) return true;
                  const q = orderSearch.toLowerCase();
                  const member = members.find(m => m.id === o.member_id);
                  const orderNum = formatOrderNumber(o, purchaseOrders.indexOf(o));
                  return orderNum.toLowerCase().includes(q) || (member?.full_name || "").toLowerCase().includes(q) || (member?.username || "").toLowerCase().includes(q) || (o.description || "").toLowerCase().includes(q);
                }).slice(0, 100).map((o, idx) => {
                  const member = members.find(m => m.id === o.member_id);
                  const orderNum = formatOrderNumber(o, purchaseOrders.indexOf(o));
                  return (
                    <tr key={o.id} className="border-b border-gray-50 hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm font-bold text-gray-900 whitespace-nowrap">#{orderNum}</td>
                      <td className="px-4 py-3 text-sm">
                        <p className="font-medium text-gray-900">{member?.full_name || "Guest"}</p>
                        {member?.phone && <p className="text-xs text-gray-400">{member.phone}</p>}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 max-w-xs">
                        <p className="truncate">{(o.description || "—").split(" | ")[0]}</p>
                        {(() => { const refPart = (o.description || "").split(" | ").find(p => p.startsWith("Ref:")); return refPart ? <p className="text-xs text-gray-400 font-mono">{refPart}</p> : null; })()}
                      </td>
                      <td className="px-4 py-3 text-sm font-bold text-gray-900">{money(Math.abs(o.amount))}</td>
                      <td className="px-4 py-3">
                        <div className="relative inline-flex items-center">
                          <select
                            value={o.status}
                            onChange={async (e) => {
                              try { await updateRecord("transactions", o.id, { status: e.target.value }); updateLocalTx(o.id, { status: e.target.value }); toast.success(`Order ${e.target.value}`); }
                              catch { toast.error("Failed to update status"); }
                            }}
                            className={`appearance-none rounded-lg pl-3 pr-8 py-1.5 text-xs font-medium border cursor-pointer
                              ${o.status === "completed" ? "bg-green-50 text-green-700 border-green-200" : o.status === "cancelled" ? "bg-red-50 text-red-700 border-red-200" : o.status === "shipped" ? "bg-blue-50 text-blue-700 border-blue-200" : o.status === "processing" ? "bg-purple-50 text-purple-700 border-purple-200" : "bg-yellow-50 text-yellow-700 border-yellow-200"}`}
                          >
                            <option value="pending">pending</option>
                            <option value="processing">processing</option>
                            <option value="shipped">shipped</option>
                            <option value="completed">delivered</option>
                            <option value="cancelled">cancelled</option>
                          </select>
                          <svg className="absolute right-1.5 pointer-events-none w-3 h-3 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-400 whitespace-nowrap">{formatDate(o.created_at || o.created_date, "MMM d, yyyy")}</td>
                      <td className="px-4 py-3">
                        {o.status === "pending" && (
                          <div className="flex gap-2">
                            <button onClick={() => approveOrder(o.id)} className="p-1.5 bg-green-100 text-green-700 rounded hover:bg-green-200" title="Approve"><Check className="w-3.5 h-3.5" /></button>
                            <button onClick={() => rejectOrder(o.id)} className="p-1.5 bg-red-100 text-red-700 rounded hover:bg-red-200" title="Cancel"><X className="w-3.5 h-3.5" /></button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Top-ups Tab */}
      {tab === "topups" && (
        <div className="bg-white rounded-3xl shadow-lg border border-gray-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr className="border-b border-gray-100">
                {["Member", "Amount", "Ref #", "Status", "Processed By", "Date", "Actions"].map(h => <th key={h} className="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase">{h}</th>)}
              </tr></thead>
              <tbody>
                {topupReqs.length === 0 ? <tr><td colSpan="7" className="text-center py-12 text-gray-400">No top-up requests</td></tr> :
                topupReqs.sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).map(r => {
                  const member = members.find(m => m.id === r.member_id);
                  const note = parseAdminNote(r.admin_note);
                  return (
                    <tr key={r.id} className="border-b border-gray-50 hover:bg-gray-50">
                      <td className="px-6 py-4 text-sm font-medium text-gray-900">{member?.full_name || "—"} <span className="text-gray-400 text-xs">@{member?.username || ""}</span></td>
                      <td className="px-6 py-4 text-sm font-bold text-gray-900">{money(r.amount)}</td>
                      <td className="px-6 py-4 text-sm text-gray-600 font-mono">{note.reference_number || "—"}</td>
                      <td className="px-6 py-4"><Badge className={r.status === "approved" ? "bg-green-100 text-green-700" : r.status === "rejected" ? "bg-red-100 text-red-700" : "bg-yellow-100 text-yellow-700"}>{r.status}</Badge></td>
                      <td className="px-6 py-4 text-sm text-gray-600">{note.processed_by ? `@${note.processed_by}` : "—"}</td>
                      <td className="px-6 py-4 text-sm text-gray-400">{formatDate(r.created_at || r.created_date, "MMM d, yyyy")}</td>
                      <td className="px-6 py-4">
                        {r.status === "pending" && (
                          <div className="flex gap-3">
                            <button onClick={() => approveTopup(r.id)} className="px-3 py-2 bg-green-100 text-green-700 rounded-lg hover:bg-green-200 font-medium text-xs flex items-center gap-1" title="Approve"><Check className="w-4 h-4" /> Approve</button>
                            <button onClick={() => rejectTopup(r.id)} className="px-3 py-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 font-medium text-xs flex items-center gap-1" title="Reject"><X className="w-4 h-4" /> Reject</button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Members Tab */}
      {tab === "members" && (
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search members..." className="pl-10" />
            </div>
          </div>

          {pendingMembers.length > 0 && (
            <div className="bg-amber-50 rounded-2xl border border-amber-200 p-4">
              <h3 className="font-bold text-amber-900 mb-3">Pending Approvals ({pendingMembers.length})</h3>
              <div className="space-y-2">
                {pendingMembers.map(m => (
                  <div key={m.id} className="flex items-center justify-between bg-white rounded-xl p-3 border border-amber-100">
                    <div>
                      <p className="font-medium text-gray-900">{m.full_name} <span className="text-gray-400 text-sm">@{m.username}</span></p>
                    </div>
                    <div className="flex gap-2">
                      <Button onClick={() => approveMember(m.id)} size="sm" className="bg-emerald-500 hover:bg-emerald-600 text-white h-8 px-3 text-xs"><Check className="w-3 h-3 mr-1" /> Approve</Button>
                      <Button onClick={() => deleteMember(m.id)} size="sm" variant="outline" className="border-red-200 text-red-600 hover:bg-red-50 h-8 px-3 text-xs"><X className="w-3 h-3" /></Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="bg-white rounded-3xl shadow-lg border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead><tr className="border-b border-gray-100">
                  {["Name", "Username", "Role", "Status", "Set Role", "Actions"].map(h => <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase whitespace-nowrap">{h}</th>)}
                </tr></thead>
                <tbody>
                  {filteredMembers.map(m => (
                    <tr key={m.id} className="border-b border-gray-50 hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm font-medium text-gray-900 whitespace-nowrap">{m.full_name}</td>
                      <td className="px-4 py-3 text-sm text-gray-600 whitespace-nowrap">@{m.username}</td>
                      <td className="px-4 py-3">
                        <Badge className={m.role === "super_admin" ? "bg-purple-100 text-purple-700" : m.role === "admin" ? "bg-blue-100 text-blue-700" : m.role === "reseller" ? "bg-teal-100 text-teal-700" : m.role === "staff" ? "bg-indigo-100 text-indigo-700" : "bg-gray-100 text-gray-600"}>
                          {m.role === "super_admin" && <Crown className="w-3 h-3 inline mr-1" />}
                          <span className="capitalize">{m.role}</span>
                        </Badge>
                      </td>
                      <td className="px-4 py-3"><Badge className={m.status === "approved" ? "bg-green-100 text-green-700" : m.status === "pending" ? "bg-yellow-100 text-yellow-700" : "bg-red-100 text-red-700"}>{m.status}</Badge></td>
                      <td className="px-4 py-3">
                        {m.status !== "deleted" ? (
                          <div className="relative inline-flex items-center">
                            <select
                              value={m.role}
                              onChange={e => changeRole(m.id, e.target.value)}
                              disabled={!isSuperAdmin && !isAdminRole && !isReseller}
                              className="appearance-none bg-[#F5F5F5] border border-gray-200 rounded-lg pl-3 pr-8 py-2 text-xs font-medium text-gray-700 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer min-w-[120px]"
                            >
                              {(isSuperAdmin || isAdminRole) && <option value="admin">Admin</option>}
                              {(isSuperAdmin || isAdminRole) && <option value="staff">Staff</option>}
                              <option value="reseller">Reseller</option>
                              <option value="member">User</option>
                            </select>
                            <svg className="absolute right-2 pointer-events-none w-3.5 h-3.5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                            </svg>
                          </div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        {m.status !== "deleted" && m.role !== "super_admin" && (
                          <button onClick={() => deleteMember(m.id)} className="p-1.5 bg-red-100 text-red-700 rounded hover:bg-red-200" title="Delete"><Trash2 className="w-3.5 h-3.5" /></button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* My Profile Tab */}
      {tab === "profiles" && (
        <AdminProfilesTab members={activeMembers} transactions={transactions} onUpdated={updateLocalMember} />
      )}

      {/* Staff Tab */}
      {tab === "staff" && (
        <div className="space-y-6">
          {staffMembers.length === 0 ? (
            <div className="bg-white rounded-3xl shadow-lg border border-gray-100 p-12 text-center">
              <Briefcase className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-400">No staff accounts yet</p>
              <p className="text-gray-400 text-sm mt-1">Promote a member to the Staff role from the Members tab to get started.</p>
            </div>
          ) : (
            <>
              {/* Staff accounts */}
              <div className="bg-white rounded-3xl shadow-lg border border-gray-100 overflow-hidden">
                <div className="p-6 border-b border-gray-100">
                  <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2"><Briefcase className="w-5 h-5 text-indigo-500" /> Staff Accounts</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead><tr className="border-b border-gray-100">
                      {["Name", "Username", "Balance"].map(h => <th key={h} className="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase">{h}</th>)}
                    </tr></thead>
                    <tbody>
                      {staffMembers.map(m => {
                        const balance = calculateWalletBalance(transactions, m.id);
                        return (
                          <tr key={m.id} className="border-b border-gray-50 hover:bg-gray-50">
                            <td className="px-6 py-4 text-sm font-medium text-gray-900">{m.full_name}</td>
                            <td className="px-6 py-4 text-sm text-gray-600">@{m.username}</td>
                            <td className="px-6 py-4 text-sm font-bold text-gray-900">{money(balance)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Pending staff withdrawals */}
              {pendingStaffWithdrawals.length > 0 && (
                <div className="bg-white rounded-3xl shadow-lg border border-gray-100 overflow-hidden">
                  <div className="p-6 border-b border-gray-100">
                    <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2"><Wallet className="w-5 h-5 text-amber-500" /> Pending Staff Withdrawals ({pendingStaffWithdrawals.length})</h2>
                    <p className="text-sm text-gray-500 mt-1">Approve or reject withdrawal requests from staff accounts. Approved withdrawals are also visible in the Orders tab.</p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead><tr className="border-b border-gray-100">
                        {["Staff Member", "Amount", "Date", "Actions"].map(h => <th key={h} className="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase">{h}</th>)}
                      </tr></thead>
                      <tbody>
                        {pendingStaffWithdrawals.map(w => {
                          const member = staffMembers.find(s => s.id === w.member_id);
                          return (
                            <tr key={w.id} className="border-b border-gray-50 hover:bg-gray-50">
                              <td className="px-6 py-4 text-sm font-medium text-gray-900">{member?.full_name || "—"} <span className="text-gray-400 text-xs">@{member?.username || ""}</span></td>
                              <td className="px-6 py-4 text-sm font-bold text-gray-900">{money(Math.abs(w.amount))}</td>
                              <td className="px-6 py-4 text-sm text-gray-400">{formatDate(w.created_at || w.created_date, "MMM d, yyyy")}</td>
                              <td className="px-6 py-4">
                                <div className="flex gap-3">
                                  <button onClick={() => setConfirmWithdrawal(w)} className="px-3 py-2 bg-green-100 text-green-700 rounded-lg hover:bg-green-200 font-medium text-xs flex items-center gap-1"><Check className="w-4 h-4" /> Approve</button>
                                  <button onClick={() => { setRejectWithdrawal(w); setRejectRemarks(""); }} className="px-3 py-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 font-medium text-xs flex items-center gap-1"><X className="w-4 h-4" /> Reject</button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Confirm Approve Withdrawal Modal */}
      {confirmWithdrawal && (
        <div className="fixed inset-0 z-100 bg-black/50 flex items-center justify-center p-4" onClick={() => !processingWithdrawal && setConfirmWithdrawal(null)}>
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6" onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2.5 bg-linear-to-br from-green-500 to-emerald-600 rounded-xl">
                <Check className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-900">Approve Withdrawal</h3>
                <p className="text-sm text-gray-500">{staffMembers.find(s => s.id === confirmWithdrawal.member_id)?.full_name || "—"}</p>
              </div>
            </div>
            <p className="text-sm text-gray-600 mb-4">
              Send <span className="font-bold text-gray-900">{money(Math.abs(confirmWithdrawal.amount))}</span> to this staff member's GCash account via PayMongo? This cannot be undone.
            </p>
            <div className="flex gap-3">
              <Button onClick={confirmApproveWithdrawal} disabled={processingWithdrawal} className="flex-1 bg-linear-to-r from-green-500 to-emerald-600 text-white">
                <Check className="w-4 h-4 mr-2" /> {processingWithdrawal ? "Sending..." : "Yes, Send Payout"}
              </Button>
              <Button onClick={() => setConfirmWithdrawal(null)} disabled={processingWithdrawal} variant="outline" className="border-gray-200">Cancel</Button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Reject Withdrawal Modal */}
      {rejectWithdrawal && (
        <div className="fixed inset-0 z-100 bg-black/50 flex items-center justify-center p-4" onClick={() => !processingWithdrawal && setRejectWithdrawal(null)}>
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6" onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2.5 bg-linear-to-br from-red-500 to-rose-600 rounded-xl">
                <X className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-900">Reject Withdrawal</h3>
                <p className="text-sm text-gray-500">{staffMembers.find(s => s.id === rejectWithdrawal.member_id)?.full_name || "—"}</p>
              </div>
            </div>
            <div className="space-y-4">
              <div>
                <Label>Remarks (required)</Label>
                <textarea value={rejectRemarks} onChange={e => setRejectRemarks(e.target.value)} rows={3}
                  placeholder="Explain why this withdrawal is being rejected"
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg resize-none mt-1" />
              </div>
              <div className="flex gap-3">
                <Button onClick={confirmRejectWithdrawal} disabled={processingWithdrawal || !rejectRemarks.trim()} className="flex-1 bg-linear-to-r from-red-500 to-rose-600 text-white disabled:opacity-40 disabled:cursor-not-allowed">
                  <X className="w-4 h-4 mr-2" /> {processingWithdrawal ? "Submitting..." : "Submit Rejection"}
                </Button>
                <Button onClick={() => setRejectWithdrawal(null)} disabled={processingWithdrawal} variant="outline" className="border-gray-200">Cancel</Button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* GCash Tab */}
      {tab === "gcash" && (
        <div className="bg-white rounded-3xl shadow-lg border border-gray-100 p-6">
          <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2"><Smartphone className="w-5 h-5 text-blue-500" /> GCash Payment Info</h2>
          {gcashInfo.find(g => g.is_active) && (
            <div className="mb-6 p-4 bg-blue-50 rounded-2xl border border-blue-100">
              <p className="text-sm text-gray-600">Current active GCash:</p>
              <p className="font-bold text-gray-900 text-lg">{gcashInfo.find(g => g.is_active).gcash_number}</p>
              <p className="text-sm text-gray-600">{gcashInfo.find(g => g.is_active).gcash_name}</p>
            </div>
          )}
          <div className="space-y-4">
            <div><Label>GCash Number</Label><Input value={gcash.gcash_number} onChange={e => setGcash({ ...gcash, gcash_number: e.target.value })} placeholder="09XX XXX XXXX" /></div>
            <div><Label>GCash Name</Label><Input value={gcash.gcash_name} onChange={e => setGcash({ ...gcash, gcash_name: e.target.value })} placeholder="Registered name" /></div>
            <Button onClick={saveGcash} className="bg-gradient-to-r from-blue-600 to-indigo-700 text-white"><Smartphone className="w-4 h-4 mr-2" /> Save GCash Info</Button>
          </div>
        </div>
      )}


      {/* Price Adjustment Tab */}
      {tab === "pricing" && (
        <div className="bg-white rounded-3xl shadow-lg border border-gray-100 p-6">
          <h2 className="text-lg font-bold text-gray-900 mb-1 flex items-center gap-2"><Tag className="w-5 h-5 text-orange-500" /> Category Price Adjustment</h2>
          <p className="text-sm text-gray-500 mb-6">
            Add a fixed amount on top of the price of every product in a category. For example, enter 10 to add ₱10 to all E-Load product cards and orders.
          </p>
          <div className="space-y-4">
            {PRICE_ADJUSTMENT_CATEGORIES.map(cat => {
              const saved = savedAdjustments[cat.id] || 0;
              return (
                <div key={cat.id} className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 bg-gray-50 rounded-2xl border border-gray-100">
                  <div className="flex-1">
                    <p className="font-medium text-gray-900">{cat.label}</p>
                    <p className="text-sm text-gray-500">
                      {cat.description} · currently {saved > 0 ? `+${money(saved)}` : "no adjustment"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="relative w-32">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">₱</span>
                      <Input
                        type="number"
                        min="0"
                        step="1"
                        value={priceAdjust[cat.id] ?? (saved || "")}
                        onChange={e => setPriceAdjust(prev => ({ ...prev, [cat.id]: e.target.value }))}
                        placeholder="0"
                        className="pl-7"
                      />
                    </div>
                    <Button onClick={() => savePriceAdjustment(cat.id)} className="bg-gradient-to-r from-amber-500 to-orange-600 text-white">Save</Button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Settings Tab */}
      {tab === "settings" && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl shadow-lg border border-gray-100 p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2"><Settings className="w-5 h-5 text-gray-500" /> System Information</h2>
            <div className="space-y-3 text-sm text-gray-600">
              <p><strong>Total Members:</strong> {activeMembers.length}</p>
              <p><strong>Approved Members:</strong> {approvedMembers.length}</p>
              <p><strong>Pending Members:</strong> {pendingMembers.length}</p>
              <p><strong>Total Products:</strong> {totalProducts}</p>
              <p><strong>Total Orders:</strong> {purchaseOrders.length}</p>
              <p><strong>Pending Top-ups:</strong> {pendingTopups.length}</p>
            </div>
          </div>

          {isSuperAdmin && (
            <div className="bg-white rounded-3xl shadow-lg border border-gray-100 p-6">
              <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2"><Smartphone className="w-5 h-5 text-blue-500" /> GCash Button Visibility</h2>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-gray-900">Show GCash Payment Button</p>
                  <p className="text-sm text-gray-500">Toggle the floating GCash payment button visible to all users.</p>
                </div>
                <button
                  onClick={async () => {
                    const existing = allSettings.find(s => s.setting_key === "gcash_button_visible");
                    const newValue = existing?.setting_value === "true" ? "false" : "true";
                    try {
                      if (existing) {
                        await updateRecord("system_settings", existing.id, { setting_value: newValue });
                      } else {
                        await createRecord("system_settings", { setting_key: "gcash_button_visible", setting_value: newValue });
                      }
                      toast.success(newValue === "true" ? "GCash button is now visible" : "GCash button is now hidden");
                      window.location.reload();
                    } catch (err) {
                      toast.error("Failed to update setting: " + (err?.message || "Unknown error"));
                    }
                  }}
                  className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${allSettings.find(s => s.setting_key === "gcash_button_visible")?.setting_value !== "false" ? "bg-blue-600" : "bg-gray-300"}`}
                >
                  <span className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${allSettings.find(s => s.setting_key === "gcash_button_visible")?.setting_value !== "false" ? "translate-x-6" : "translate-x-1"}`} />
                </button>
              </div>
            </div>
          )}

          {isSuperAdmin && (
            <div className="bg-white rounded-3xl shadow-lg border border-gray-100 p-6">
              <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2"><ShoppingCart className="w-5 h-5 text-indigo-500" /> Online Shop Visibility</h2>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-gray-900">Hide Best Sellers Section</p>
                  <p className="text-sm text-gray-500">Toggle the Best Sellers section off in the online shop.</p>
                </div>
                <button
                  onClick={toggleBestSellersHidden}
                  className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${allSettings.find(s => s.setting_key === "best_sellers_hidden")?.setting_value === "true" ? "bg-blue-600" : "bg-gray-300"}`}
                >
                  <span className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${allSettings.find(s => s.setting_key === "best_sellers_hidden")?.setting_value === "true" ? "translate-x-6" : "translate-x-1"}`} />
                </button>
              </div>
            </div>
          )}

          {isDokAccount && (
            <div className="bg-white rounded-3xl shadow-lg border border-gray-100 p-6">
              <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2"><Wallet className="w-5 h-5 text-orange-500" /> Tabs &amp; Reseller Visibility</h2>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-gray-900">Hide Top-ups Tab, JoyTel Orders &amp; Reseller Panel</p>
                  <p className="text-sm text-gray-500">Hide the Top-ups tab in this panel, plus the JoyTel Orders and Reseller Panel links and reseller shortcuts everywhere.</p>
                </div>
                <button
                  onClick={toggleTopupsJoytelOrdersHidden}
                  className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${topupsJoytelOrdersHidden ? "bg-blue-600" : "bg-gray-300"}`}
                >
                  <span className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${topupsJoytelOrdersHidden ? "translate-x-6" : "translate-x-1"}`} />
                </button>
              </div>
            </div>
          )}

          {isDokAccount && (
            <div className="bg-white rounded-3xl shadow-lg border border-gray-100 p-6">
              <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2"><Download className="w-5 h-5 text-teal-600" /> Export Visibility</h2>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-gray-900">Hide Export CSV Button</p>
                  <p className="text-sm text-gray-500">Hide the Export CSV button in the admin panel header.</p>
                </div>
                <button
                  onClick={toggleExportCsvHidden}
                  className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${allSettings.find(s => s.setting_key === "export_csv_hidden")?.setting_value === "true" ? "bg-blue-600" : "bg-gray-300"}`}
                >
                  <span className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${allSettings.find(s => s.setting_key === "export_csv_hidden")?.setting_value === "true" ? "translate-x-6" : "translate-x-1"}`} />
                </button>
              </div>
            </div>
          )}

          {isDokAccount && (
            <div className="bg-white rounded-3xl shadow-lg border border-gray-100 p-6">
              <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2"><Smartphone className="w-5 h-5 text-blue-500" /> JoyTel Menu Visibility</h2>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-gray-900">Hide JoyTel Pages</p>
                  <p className="text-sm text-gray-500">Hide JoyTel Dashboard, JoyTel Test and JoyTel Login from the navigation menu.</p>
                </div>
                <button
                  onClick={toggleJoytelHidden}
                  className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${allSettings.find(s => s.setting_key === "joytel_pages_hidden")?.setting_value === "true" ? "bg-blue-600" : "bg-gray-300"}`}
                >
                  <span className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${allSettings.find(s => s.setting_key === "joytel_pages_hidden")?.setting_value === "true" ? "translate-x-6" : "translate-x-1"}`} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

    </div>
  );
}
