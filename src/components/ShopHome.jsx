import React, { useState, useMemo, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Search, ShoppingCart, X, Check, Star, ArrowRight, Plus, Wallet, Store } from "lucide-react";
import toast from "react-hot-toast";
import { payFromWallet, summarizeOrders } from "../lib/orders";
import { useTable, useCurrentMember, useProductPage, useProductCount } from "../lib/useData";
import { money, FALLBACK_PRODUCTS, SHOP_CATEGORIES,
  getProductBadge, getFinalPrice, getCategoryAdjustments, getResellerPrices, getResellerPrice, getResellerShopOverrides, applyResellerShopOverrides, calculateWalletBalance, isJoytelRecharge, needsMobile, deliveryFor, isEsimProduct } from "../lib/helpers";
import { useCart } from "../lib/CartContext";
import { Button, Input } from "./ui";
import ProductCard from "./ProductCard";
import ProductEditModal from "./ProductEditModal";
import { sortProductsByOrder } from "../lib/productSort";

const PAGE_SIZE = 24;

export default function ShopHome({ readOnly = false, headerSearch = "", resellerUsername = "" }) {
  const nav = useNavigate();
  const [search, setSearch] = useState(headerSearch);
  const [filterCategory, setFilterCategory] = useState("load");
  const { cart, addToCart: cartAddToCart, removeFromCart, updateQty, clearCart, cartOpen: checkoutOpen, setCartOpen: setCheckoutOpen } = useCart();
  const [mobileNumber, setMobileNumber] = useState("");
  const [serial, setSerial] = useState("");
  const [address, setAddress] = useState("");
  const [addressEdited, setAddressEdited] = useState(false);
  const [mobileEdited, setMobileEdited] = useState(false);
  const [email, setEmail] = useState("");
  const [emailEdited, setEmailEdited] = useState(false);
  const [buying, setBuying] = useState(false);
  const [editProduct, setEditProduct] = useState(null);
  const [draggedId, setDraggedId] = useState(null);
  const [dragOverId, setDragOverId] = useState(null);
  const [sortVersion, setSortVersion] = useState(0);

  // Sync header search (from PublicShop) with internal search state
  useEffect(() => { setSearch(headerSearch); }, [headerSearch]);

  const { data: members = [] } = useTable("members", { enabled: !readOnly });
  const { data: transactions = [], addLocalRecord: addLocalTx, refetch: refetchTx } = useTable("transactions", { enabled: !readOnly });
  const { data: shopSettings = [], refetch: refetchSettings } = useTable("system_settings");
  // Admin-set surcharge per category (load / esim / sim), added to every card's price.
  const priceAdjustments = getCategoryAdjustments(shopSettings);
  // Reseller shop link (/Shop/:username): resolve the reseller and their price tags.
  const { data: resellerRows = [] } = useTable("members", { enabled: !!resellerUsername });
  const { currentMember } = useCurrentMember(members);
  // A member who registered through a reseller link stays locked to that reseller.
  const lockedReseller = currentMember?.referrer_id ? members.find(m => m.id === currentMember.referrer_id) : null;
  const reseller = resellerUsername
    ? resellerRows.find(m => String(m.username || "").toLowerCase() === String(resellerUsername).toLowerCase())
    : lockedReseller;
  // A reseller editing their own shop only changes that shop: card overrides and
  // price tags are stored per member and applied only when that shop is shown.
  const ownResellerId = currentMember?.role === "reseller" ? currentMember.id : null;
  const shopOwnerId = reseller?.id || ownResellerId;
  const resellerPrices = useMemo(() => getResellerPrices(shopSettings, shopOwnerId), [shopSettings, shopOwnerId]);
  const shopOverrides = useMemo(() => getResellerShopOverrides(shopSettings, shopOwnerId), [shopSettings, shopOwnerId]);
  const withShopOverrides = (list) => applyResellerShopOverrides(list, shopOverrides);
  const hasResellerPrices = Object.keys(resellerPrices).length > 0;
  const memberRole0 = currentMember?.role;
  const canSeeInactive = !readOnly && (memberRole0 === "super_admin" || memberRole0 === "admin" || memberRole0 === "reseller" || currentMember?.username === "dok");
  // Zero-based page index: page 0 holds the cheapest products.
  const [page, setPage] = useState(0);
  useEffect(() => { setPage(0); }, [search, filterCategory, canSeeInactive]);
  // Featured / best sellers come from the first page of the curated order;
  // the "All Products" grid is paged + searched on the server (thousands of rows).
  const { data: topProducts = [], isLoading: topLoading, updateLocalRecord: updateTopLocal, refetch: refetchTop } =
    useProductPage({ activeOnly: !canSeeInactive, pageSize: 40 });
  // SIM products are retired: keep the category tab but never list its cards.
  const gridCategory = filterCategory === "sim" ? "__none__" : filterCategory;
  const { data: products = [], total, isLoading: productsLoading, refetch: refetchGrid, updateLocalRecord: updateGridLocal } =
    useProductPage({ category: gridCategory, query: search, activeOnly: !canSeeInactive, page, pageSize: PAGE_SIZE, sort: "price" });
  const updateLocalRecord = (id, u) => { updateTopLocal(id, u); updateGridLocal(id, u); };
  const addLocalRecord = () => { refetchTop(); refetchGrid(); };
  const refetchProducts = () => { refetchTop(); refetchGrid(); };

  // Prefill delivery details from the member's profile, unless they've edited them for this order
  useEffect(() => {
    if (currentMember && !mobileEdited) setMobileNumber(currentMember.phone || "");
    if (currentMember && !addressEdited) setAddress(currentMember.address || "");
    if (currentMember && !emailEdited) setEmail(currentMember.email || "");
  }, [currentMember?.id]);

  const memberRole = currentMember?.role;
  const canManage = !readOnly && (memberRole === "super_admin" || memberRole === "admin" || memberRole === "reseller" || currentMember?.username === "dok");
  // Adding a card writes to the shared catalog, so only admins may do it.
  const canAddProduct = memberRole === "super_admin" || memberRole === "admin" || currentMember?.username === "dok";

  const productCountAll = useProductCount();
  // No catalogue rows are readable (empty/unavailable database): show the built-in
  // demo products, and search/category must filter those too — otherwise typing
  // anything into the search box would hide every card.
  const showFallback = !topLoading && !productsLoading && topProducts.length === 0;
  const orderedProducts = showFallback ? withShopOverrides(sortProductsByOrder(FALLBACK_PRODUCTS)) : withShopOverrides(topProducts);
  const searchTerm = search.trim().toLowerCase();
  const matchesSearch = p => !searchTerm || [p.name, p.description, p.network, p.category]
    .some(v => String(v || "").toLowerCase().includes(searchTerm));
  const filtered = showFallback
    ? orderedProducts
        .filter(p => p.category === filterCategory && filterCategory !== "sim" && matchesSearch(p))
        .sort((a, b) => getFinalPrice(a, priceAdjustments) - getFinalPrice(b, priceAdjustments))
    : withShopOverrides(products);

  const walletBalance = currentMember ? calculateWalletBalance(transactions, currentMember.id) : 0;

  const featured = orderedProducts.slice(0, 4);
  const bestSellers = orderedProducts.filter(p => getProductBadge(p) === "best_seller").slice(0, 5);
  const bestSellerList = bestSellers.length > 0 ? bestSellers : orderedProducts.slice(4, 9);
  // Admin toggle in the panel's Settings tab hides the Best Sellers section.
  const bestSellersHidden = shopSettings.find(s => s.setting_key === "best_sellers_hidden")?.setting_value === "true";

  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  function addToCart(product) {
    if (hasResellerPrices) {
      // Charge the reseller's price tag on their shop link.
      cartAddToCart({ ...product, price: getResellerPrice(product, priceAdjustments, resellerPrices), discount_percent: 0 }, null);
    } else {
      cartAddToCart(product, priceAdjustments);
    }
    toast.success(`${product.name} added to cart`);
  }

  function handleEditSaved(updatedProduct) {
    if (updatedProduct?.id) {
      const exists = products.some(p => String(p.id) === String(updatedProduct.id));
      if (exists) updateLocalRecord(updatedProduct.id, updatedProduct);
      else addLocalRecord(updatedProduct);
      setSortVersion(v => v + 1);
    } else { refetchProducts(); }
    refetchSettings();
    setEditProduct(null);
    nav("/");
  }

  async function handleCheckout(paymentMethod) {
    if (!currentMember) { nav("/MemberLogin"); return; }
    const hasLoad = cart.some(i => i.category === "load");
    const hasSim = cart.some(i => i.category === "sim");
    const hasMobile = cart.some(needsMobile);
    const hasEsim = cart.some(isEsimProduct);
    if (cart.some(isJoytelRecharge) && !serial.trim()) { toast.error("Please enter your SIM number"); return; }
    if (hasMobile && !mobileNumber.trim()) { toast.error("Please enter a mobile number for your order"); return; }
    if (hasSim && !address.trim()) { toast.error("Please enter a delivery address for SIM cards"); return; }
    if (hasEsim && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { toast.error("Please enter a valid email address — the eSIM QR code is sent there"); return; }
    const isWallet = paymentMethod === "wallet";
    if (isWallet && walletBalance < cartTotal) { toast.error("Insufficient wallet balance. Please top up first."); return; }
    setBuying(true);
    try {
      if (isWallet) {
        const out = await payFromWallet(
          currentMember.id,
          cart.map(i => ({
            product_id: i.id, qty: i.qty,
            delivery: deliveryFor(i, { mobile: mobileNumber, address, serial, email }),
          })),
        );
        out.transactions.forEach(addLocalTx);
        summarizeOrders(out.orders, toast);
        refetchTx();
        clearCart(); setCheckoutOpen(false);
      } else {
        const res = await fetch("/api/paymongo/create-link", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            amount: cartTotal,
            member_id: currentMember.id,
            purpose: "purchase",
            items: cart.map(i => ({ product_id: i.id, name: i.name, price: i.price, qty: i.qty, category: i.category, delivery: isJoytelRecharge(i) ? serial.trim() : undefined })),
            delivery: hasMobile ? mobileNumber : (cart.every(isEsimProduct) ? email.trim() : address),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to create payment link");
        clearCart();
        window.location.href = data.checkout_url;
      }
    } catch (err) { toast.error(err?.message || "Failed to place order"); }
    setBuying(false);
  }

  const cardProps = {
    adjustments: priceAdjustments, canManage, onEdit: setEditProduct, onAddToCart: addToCart,
    priceOverrides: hasResellerPrices ? resellerPrices : null,
    linkQuery: reseller?.username ? `?r=${encodeURIComponent(reseller.username)}` : "",
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
      {reseller && (
        <div className="mb-4 flex items-center gap-2 rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          <Store className="w-4 h-4" />
          <span>
            {lockedReseller && !resellerUsername
              ? <>Your reseller is <strong>@{reseller.username}</strong> — prices on this page are set by them.</>
              : <>You're shopping with <strong>@{reseller.username}</strong> — prices on this page are set by this reseller.</>}
          </span>
        </div>
      )}
      {/* Hero Section */}
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }}
        className="relative bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 rounded-3xl overflow-hidden mb-8">
        <div className="px-6 py-10 sm:px-12 sm:py-16">
          <h1 className="text-4xl sm:text-5xl font-extrabold text-gray-900">
            KONECT<span className="text-indigo-600"> ONLINE SHOP!</span>
          </h1>
          <p className="text-gray-500 mt-3 text-lg">Browse and purchase prepaid load and SIM cards for all networks.</p>
          <div className="flex gap-3 mt-6">
            <a href="#all-products"><Button className="bg-indigo-600 hover:bg-indigo-700 text-white">Shop Now <ArrowRight className="w-4 h-4 ml-1" /></Button></a>
            {!currentMember && <Link to="/MemberLogin"><Button variant="outline" className="border-gray-300">Log In</Button></Link>}
          </div>
          <div className="flex gap-8 mt-8">
            <div><p className="text-2xl font-extrabold text-gray-900">{showFallback ? orderedProducts.length : (productCountAll ?? orderedProducts.length)}+</p><p className="text-xs text-gray-400 uppercase">Products</p></div>
            <div><p className="text-2xl font-extrabold text-gray-900">10K+</p><p className="text-xs text-gray-400 uppercase">Happy Customers</p></div>
            <div><p className="text-2xl font-extrabold text-gray-900 flex items-center gap-1">4.9 <Star className="w-4 h-4 text-yellow-400 fill-yellow-400" /></p><p className="text-xs text-gray-400 uppercase">Rating</p></div>
          </div>
        </div>
      </motion.div>

      {/* Wallet + Cart bar for logged-in users */}
      {currentMember && (
        <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
          <div className="flex items-center gap-3 bg-emerald-50 border border-emerald-200 rounded-2xl px-5 py-3">
            <Wallet className="w-5 h-5 text-emerald-600" />
            <div>
              <p className="text-xs text-emerald-600">Wallet Balance</p>
              <p className="font-bold text-emerald-700 text-lg">{money(walletBalance)}</p>
            </div>
            <Link to="/Wallet"><Button size="sm" variant="outline" className="ml-2 border-emerald-300 text-emerald-700">Top Up</Button></Link>
          </div>
          <button onClick={() => setCheckoutOpen(true)} className="relative hidden sm:flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-5 py-3 rounded-2xl shadow-lg transition-all">
            <ShoppingCart className="w-5 h-5" /> Cart
            {cart.length > 0 && <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs w-6 h-6 rounded-full flex items-center justify-center font-bold">{cart.length}</span>}
          </button>
        </div>
      )}
      {/* Search bar above product gallery */}
      <div className="mb-6">
        <div className="relative max-w-2xl mx-auto">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-indigo-500" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search products, networks, categories..."
            className="w-full h-14 pl-12 pr-4 rounded-full border-2 border-indigo-300 bg-white outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/20 transition-all text-base shadow-lg shadow-indigo-200/60 placeholder:text-gray-400"
          />
        </div>
      </div>



      {/* Shop by Category */}
      <section className="mb-10">
        <div className="mb-4">
          <h2 className="text-2xl font-bold text-gray-900">Shop by Category</h2>
          <p className="text-gray-500 text-sm">Find exactly what you're looking for.</p>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-4">
          {SHOP_CATEGORIES.map(cat => (
            <button key={cat.id} onClick={() => { setFilterCategory(cat.id); document.getElementById("all-products")?.scrollIntoView({ behavior: "smooth" }); }}
              className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 text-center hover:shadow-md hover:border-indigo-300 transition-all">
              <div className="text-3xl mb-2">{cat.icon}</div>
              <p className="text-sm font-medium text-gray-700">{cat.label}</p>
            </button>
          ))}
        </div>
      </section>

      {/* Best Sellers */}
      {!bestSellersHidden && bestSellerList.length > 0 && (
        <section className="mb-10">
          <div className="mb-4">
            <p className="text-xs font-bold text-indigo-600 uppercase">Trending Now</p>
            <h2 className="text-2xl font-bold text-gray-900">Best Sellers</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {bestSellerList.map((p, i) => <ProductCard key={p.id} product={p} index={i} {...cardProps} />)}
          </div>
        </section>
      )}

      {/* All Products */}
      <section id="all-products" className="mb-10 scroll-mt-20">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-bold text-gray-900">All Products <span className="text-gray-400 text-base font-normal">({showFallback ? filtered.length : total} items)</span></h2>
          {canAddProduct && <Button onClick={() => setEditProduct({})} className="bg-indigo-600 hover:bg-indigo-700 text-white"><Plus className="w-4 h-4" /> Add Product</Button>}
        </div>

        {/* Category tabs + search */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <div className="flex items-center gap-2">
            <div className="flex gap-2 flex-wrap flex-1">
              {SHOP_CATEGORIES.map(cat => (
                <button key={cat.id} onClick={() => setFilterCategory(cat.id)} className={`px-4 py-2 rounded-xl text-sm font-medium transition ${filterCategory === cat.id ? "bg-indigo-600 text-white" : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"}`}>{cat.label}</button>
              ))}
            </div>
            {/* Cart button moved here on mobile */}
            {currentMember && (
              <button onClick={() => setCheckoutOpen(true)} aria-label="Cart" className="relative flex sm:hidden shrink-0 items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold px-4 py-2 rounded-xl shadow-md transition-all">
                <ShoppingCart className="w-4 h-4" /> Cart
                {cart.length > 0 && <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs w-5 h-5 rounded-full flex items-center justify-center font-bold">{cart.length}</span>}
              </button>
            )}
          </div>
          <div className="relative flex-1 sm:max-w-xs sm:ml-auto">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search products..." className="pl-10" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((p, i) => <ProductCard key={p.id} product={p} index={i} {...cardProps} />)}
        </div>
        {total > PAGE_SIZE && (
          <div className="flex items-center justify-center gap-3 mt-8">
            <Button variant="outline" disabled={page === 0} onClick={() => setPage(p => Math.max(0, p - 1))}>Previous</Button>
            <span className="text-sm text-gray-500">Page {page + 1} of {Math.ceil(total / PAGE_SIZE)}</span>
            <Button variant="outline" disabled={(page + 1) * PAGE_SIZE >= total} onClick={() => setPage(p => p + 1)}>Next</Button>
          </div>
        )}
        {filtered.length === 0 && !productsLoading && <div className="text-center py-16"><p className="text-gray-400 text-lg">No products found.</p></div>}
      </section>

      {/* CTA */}
      {!currentMember && (
        <section className="bg-gradient-to-r from-indigo-600 to-purple-600 rounded-3xl p-8 text-center text-white mb-8">
          <h2 className="text-2xl font-bold">Join Konect & unlock member perks</h2>
          <p className="text-indigo-100 mt-2">Create an account to track orders, save favorites, and get exclusive member-only deals.</p>
          <div className="flex justify-center gap-3 mt-6">
            <Link to="/Register"><Button className="bg-white text-indigo-600 hover:bg-indigo-50">Create Free Account</Button></Link>
            <Link to="/MemberLogin"><Button variant="outline" className="border-white text-white hover:bg-white/10">Log In</Button></Link>
          </div>
        </section>
      )}

      {/* Checkout modal */}
      {checkoutOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-4" onClick={() => setCheckoutOpen(false)}>
          <motion.div initial={{ y: 50, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="bg-white rounded-3xl shadow-2xl w-full max-w-md max-h-[85vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h3 className="font-bold text-gray-900">Checkout</h3>
              <button onClick={() => setCheckoutOpen(false)} className="p-2 rounded-lg hover:bg-gray-100"><X className="w-5 h-5 text-gray-500" /></button>
            </div>
            <div className="p-6">
              {cart.length === 0 ? <p className="text-center text-gray-400 py-8">Your cart is empty.</p> : (
                <>
                  <div className="space-y-3 mb-4">
                    {cart.map(item => (
                      <div key={item.id} className="flex items-center justify-between">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 truncate">{item.name}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <button onClick={() => updateQty(item.id, -1)} className="w-6 h-6 rounded border border-gray-200 text-gray-600">−</button>
                            <span className="text-sm w-6 text-center">{item.qty}</span>
                            <button onClick={() => updateQty(item.id, 1)} className="w-6 h-6 rounded border border-gray-200 text-gray-600">+</button>
                            <button onClick={() => removeFromCart(item.id)} className="ml-2 text-red-400 hover:text-red-600"><X className="w-4 h-4" /></button>
                          </div>
                        </div>
                        <p className="font-bold text-gray-900 text-sm">{money(item.price * item.qty)}</p>
                      </div>
                    ))}
                  </div>
                  {cart.some(isJoytelRecharge) && (
                    <div className="mb-4">
                      <label className="text-sm font-medium text-gray-700">SIM number</label>
                      <Input value={serial} onChange={e => setSerial(e.target.value)} placeholder="Enter your SIM number" className="mt-1" />
                    </div>
                  )}
                  {cart.some(needsMobile) && (
                    <div className="mb-4">
                      <div className="flex items-center justify-between">
                        <label className="text-sm font-medium text-gray-700">Mobile Number {cart.some(i => i.category === "load") ? "(for load)" : "(for your order)"}</label>
                        <button type="button" onClick={() => { setMobileEdited(true); setMobileNumber(""); }} className="text-xs text-indigo-600 hover:underline">Use a different number</button>
                      </div>
                      <Input value={mobileNumber} onChange={e => { setMobileEdited(true); setMobileNumber(e.target.value); }} placeholder="09XX XXX XXXX" className="mt-1" />
                    </div>
                  )}
                  {cart.some(isEsimProduct) && (
                    <div className="mb-4">
                      <div className="flex items-center justify-between">
                        <label className="text-sm font-medium text-gray-700">Email Address (for eSIM QR code)</label>
                        <button type="button" onClick={() => { setEmailEdited(true); setEmail(""); }} className="text-xs text-indigo-600 hover:underline">Use a different email</button>
                      </div>
                      <Input type="email" value={email} onChange={e => { setEmailEdited(true); setEmail(e.target.value); }} placeholder="you@example.com" className="mt-1" />
                      <p className="text-xs text-gray-500 mt-1">The eSIM QR code is emailed to this address after payment.</p>
                    </div>
                  )}
                  {cart.some(i => i.category === "sim") && (
                    <div className="mb-4">
                      <div className="flex items-center justify-between">
                        <label className="text-sm font-medium text-gray-700">Delivery Address (for SIM)</label>
                        <button type="button" onClick={() => { setAddressEdited(true); setAddress(""); }} className="text-xs text-indigo-600 hover:underline">Use a different address</button>
                      </div>
                      <Input value={address} onChange={e => { setAddressEdited(true); setAddress(e.target.value); }} placeholder="House #, Street, City" className="mt-1" />
                    </div>
                  )}
                  {currentMember && (
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm text-gray-500">Wallet Balance</span>
                      <span className="font-bold text-emerald-600">{money(walletBalance)}</span>
                    </div>
                  )}
                  <div className="border-t border-gray-100 pt-4 flex items-center justify-between mb-4">
                    <span className="font-bold text-gray-900">Total: {money(cartTotal)}</span>
                    {currentMember && walletBalance < cartTotal && <span className="text-sm text-red-600">Insufficient balance</span>}
                  </div>
                  {!currentMember ? (
                    <Button onClick={() => handleCheckout()} className="w-full !bg-emerald-600 hover:!bg-emerald-700 text-white h-12 rounded-xl font-bold">
                      <Check className="w-5 h-5 mr-2" /> Login to Checkout
                    </Button>
                  ) : (
                    <div className="grid grid-cols-2 gap-3">
                      <Button onClick={() => handleCheckout("kabaro")} disabled={buying} className="bg-gradient-to-r from-amber-500 to-orange-600 text-white h-12 rounded-xl font-bold">
                        {buying ? "Placing..." : <><ShoppingCart className="w-5 h-5 mr-2" /> Pay via PayMongo</>}
                      </Button>
                      <Button onClick={() => handleCheckout("wallet")} disabled={buying || walletBalance < cartTotal} className="bg-gradient-to-r from-emerald-500 to-teal-600 text-white h-12 rounded-xl font-bold disabled:opacity-40 disabled:cursor-not-allowed">
                        {buying ? "Placing..." : <><Check className="w-5 h-5 mr-2" /> Pay from Wallet</>}
                      </Button>
                    </div>
                  )}
                </>
              )}
            </div>
          </motion.div>
        </div>
      )}

      {/* Edit modal */}
      {editProduct && <ProductEditModal product={editProduct} onClose={() => setEditProduct(null)} onSaved={handleEditSaved} resellerId={ownResellerId} settings={shopSettings} />}
    </div>
  );
}
