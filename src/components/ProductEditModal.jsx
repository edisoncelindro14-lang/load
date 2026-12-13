import React, { useState, useRef } from "react";
import { motion } from "framer-motion";
import { X, Upload, Loader2, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { updateRecord, createRecord, deleteRecord } from "../lib/useData";
import { uploadToCloudinary } from "../lib/cloudinary";
import { NETWORKS, NETWORK_COLORS, resellerShopKey, resellerPricesKey } from "../lib/helpers";
import { Button, Input, Label, Badge } from "./ui";
import JoytelCatalogPicker from "./JoytelCatalogPicker";
import { productFromCatalog } from "../lib/joytelCatalog";

export default function ProductEditModal({ product, onClose, onSaved, resellerId = null, settings = [] }) {
  // Fallback products use string IDs like "fl-g50" — not real DB records.
  // Treat them as new products so we create a DB record instead of failing to update.
  const isUUID = (id) => typeof id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
  const isEditing = !!product?.id && isUUID(product.id);
  const [form, setForm] = useState({
    name: product?.name || "",
    price: product?.price || "",
    description: product?.description || "",
    category: product?.category || "load",
    network: product?.network || "Globe",
    image_url: product?.image_url || "",
    is_active: product?.is_active !== false,
    best_seller: product?.best_seller || false,
    has_discount: !!product?.discount_percent,
    discount_percent: product?.discount_percent || "",
    joytel_enabled: product?.joytel_enabled || false,
    joytel_product_code: product?.joytel_product_code || "",
    joytel_type: product?.joytel_type || 3,
    joytel_warehouse: product?.joytel_warehouse || "",
  });
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(product?.image_url || "");
  const [saving, setSaving] = useState(false);
  const [showCatalog, setShowCatalog] = useState(false);
  const fileRef = useRef(null);

  function update(field, value) {
    setForm(prev => {
      const next = { ...prev, [field]: value };
      // JoyTel recharges are load products: keep them out of SIM/eSIM.
      if (field === "joytel_type" && Number(value) === 9) next.category = "load";
      return next;
    });
  }

  function applyCatalog(row) {
    const p = productFromCatalog(row, "");
    setForm(prev => ({
      ...prev,
      name: prev.name.trim() ? prev.name : p.name,
      description: prev.description.trim() ? prev.description : p.description,
      category: "esim", network: "JoyTel",
      joytel_enabled: true, joytel_product_code: row.code, joytel_type: 3, joytel_warehouse: "",
    }));
    setShowCatalog(false);
  }

  function handleImageChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toast.error("Image must be under 5MB"); return; }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  }

  async function uploadImage(file) {
    if (!file) return form.image_url;
    return await uploadToCloudinary(file, "products");
  }

  // Reseller edits never touch the shared products table: they are stored as
  // this reseller's own shop overrides (plus their price tag), so no other
  // reseller's shop and no admin change is affected.
  async function saveResellerOverride(details, price) {
    const readJson = (key) => {
      const row = (settings || []).find(s => s.setting_key === key);
      try { return { row, value: JSON.parse(row?.setting_value || "{}") || {} }; } catch { return { row, value: {} }; }
    };
    const shop = readJson(resellerShopKey(resellerId));
    const shopNext = { ...shop.value, [product.id]: { ...(shop.value[product.id] || {}), ...details } };
    if (shop.row) await updateRecord("system_settings", shop.row.id, { setting_value: JSON.stringify(shopNext) });
    else await createRecord("system_settings", { setting_key: resellerShopKey(resellerId), setting_value: JSON.stringify(shopNext) });

    if (price) {
      const tags = readJson(resellerPricesKey(resellerId));
      const tagsNext = { ...tags.value, [product.id]: price };
      if (tags.row) await updateRecord("system_settings", tags.row.id, { setting_value: JSON.stringify(tagsNext) });
      else await createRecord("system_settings", { setting_key: resellerPricesKey(resellerId), setting_value: JSON.stringify(tagsNext) });
    }
    return shopNext[product.id];
  }

  async function handleSave() {
    if (!form.name.trim()) { toast.error("Product name is required"); return; }
    if (!form.price || parseFloat(form.price) <= 0) { toast.error("Valid price is required"); return; }
    setSaving(true);
    try {
      const imageUrl = imageFile ? await uploadImage(imageFile) : form.image_url;
      const payload = {
        name: form.name.trim(),
        price: parseFloat(form.price),
        description: form.description.trim(),
        category: form.joytel_enabled && Number(form.joytel_type) === 9 ? "load" : form.category,
        network: form.network,
        image_url: imageUrl,
        is_active: form.is_active,
        best_seller: form.best_seller,
        discount_percent: form.has_discount ? (parseFloat(form.discount_percent) || 0) : 0,
        joytel_enabled: form.joytel_enabled,
        joytel_product_code: form.joytel_enabled ? form.joytel_product_code.trim() : null,
        joytel_type: form.joytel_enabled ? Number(form.joytel_type) || 3 : null,
        joytel_warehouse: form.joytel_enabled ? form.joytel_warehouse.trim() : null,
      };

      if (resellerId) {
        const details = await saveResellerOverride({
          name: payload.name,
          description: payload.description,
          category: payload.category,
          network: payload.network,
          image_url: payload.image_url,
          is_active: payload.is_active,
          discount_percent: payload.discount_percent,
        }, payload.price);
        toast.success("Saved to your shop only");
        onSaved({ ...product, ...details, price: payload.price });
      } else if (isEditing) {
        const result = await updateRecord("products", product.id, payload);
        toast.success("Product updated");
        onSaved(result);
      } else {
        const result = await createRecord("products", payload);
        toast.success("Product added");
        onSaved(result);
      }
    } catch (err) {
      console.error("Save product error:", err);
      toast.error("Failed to save product: " + (err?.message || "Unknown error"));
    }
    setSaving(false);
  }

  async function handleDelete() {
    if (!isEditing) return;
    if (!confirm(resellerId
      ? `Hide "${product.name}" from your shop? Other shops are not affected.`
      : `Delete "${product.name}"? This cannot be undone.`)) return;
    setSaving(true);
    try {
      if (resellerId) {
        await saveResellerOverride({ is_active: false }, null);
        toast.success("Card hidden in your shop");
        onSaved({ ...product, is_active: false });
      } else {
        await deleteRecord("products", product.id);
        toast.success("Product deleted");
        onSaved();
      }
    } catch {
      toast.error(resellerId ? "Failed to hide product" : "Failed to delete product");
    }
    setSaving(false);
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
      onClick={onClose}>
      <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
        className="bg-white rounded-3xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 sticky top-0 bg-white z-10">
          <h2 className="text-lg font-bold text-gray-900">{isEditing ? "Edit Product" : "Add Product"}</h2>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-gray-100">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* Image upload */}
          <div>
            <Label>Product Image</Label>
            <div className="mt-1 flex items-center gap-4">
              <div className="w-24 h-24 rounded-2xl border-2 border-dashed border-gray-200 overflow-hidden bg-gray-50 flex items-center justify-center">
                {imagePreview ? (
                  <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                ) : (
                  <Upload className="w-8 h-8 text-gray-300" />
                )}
              </div>
              <div className="flex-1">
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
                <Button type="button" variant="outline" onClick={() => fileRef.current?.click()} className="border-gray-200 text-sm">
                  <Upload className="w-4 h-4" /> {imagePreview ? "Change Image" : "Upload Image"}
                </Button>
                {imagePreview && (
                  <button onClick={() => { setImageFile(null); setImagePreview(""); update("image_url", ""); }}
                    className="ml-2 text-sm text-red-500 hover:text-red-600">Remove</button>
                )}
              </div>
            </div>
          </div>

          {/* Name */}
          <div>
            <Label>Product Name</Label>
            <Input value={form.name} onChange={e => update("name", e.target.value)} placeholder="e.g. Globe Load ₱50" />
          </div>

          {/* Price + Category */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Price (₱)</Label>
              <Input type="number" value={form.price} onChange={e => update("price", e.target.value)} placeholder="50" />
            </div>
            <div>
              <Label>Category</Label>
              <select value={form.category} onChange={e => update("category", e.target.value)}
                className="w-full h-10 px-3 border border-gray-200 rounded-lg">
                <option value="load">E-Load</option>
                <option value="sim">SIM Card</option>
                <option value="esim">eSIM</option>
              </select>
            </div>
          </div>

          {/* Description */}
          <div>
            <Label>Description</Label>
            <textarea value={form.description} onChange={e => update("description", e.target.value)}
              placeholder="Product description" rows={2}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg resize-none" />
          </div>

          {/* Availability toggle */}
          <div className="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
            <div>
              <p className="text-sm font-medium text-gray-900">Available for purchase</p>
              <p className="text-xs text-gray-500">When off, shows "Not Available" stamp</p>
            </div>
            <button onClick={() => update("is_active", !form.is_active)}
              className={`relative w-12 h-6 rounded-full transition ${form.is_active ? "bg-green-500" : "bg-gray-300"}`}>
              <span className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-all ${form.is_active ? "left-6" : "left-0.5"}`} />
            </button>
          </div>

          {/* Best Seller toggle */}
          <div className="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
            <div>
              <p className="text-sm font-medium text-gray-900">Best Seller</p>
              <p className="text-xs text-gray-500">Shows a "BEST SELLER" badge on the product</p>
            </div>
            <button onClick={() => update("best_seller", !form.best_seller)}
              className={`relative w-12 h-6 rounded-full transition ${form.best_seller ? "bg-orange-500" : "bg-gray-300"}`}>
              <span className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-all ${form.best_seller ? "left-6" : "left-0.5"}`} />
            </button>
          </div>

          {/* Discount toggle + amount */}
          <div className="p-3 bg-gray-50 rounded-xl space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-900">Discount</p>
                <p className="text-xs text-gray-500">Shows a discount badge and % off the price</p>
              </div>
              <button onClick={() => update("has_discount", !form.has_discount)}
                className={`relative w-12 h-6 rounded-full transition ${form.has_discount ? "bg-red-500" : "bg-gray-300"}`}>
                <span className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-all ${form.has_discount ? "left-6" : "left-0.5"}`} />
              </button>
            </div>
            {form.has_discount && (
              <div>
                <Label>Discount Percent (%)</Label>
                <Input type="number" min="0" max="100" value={form.discount_percent} onChange={e => update("discount_percent", e.target.value)} placeholder="e.g. 20" />
              </div>
            )}
          </div>

          {/* JoyTel order details */}
          <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-900">JoyTel Product</p>
                <p className="text-xs text-gray-500">Link this product to a JoyTel eSIM/SIM order</p>
              </div>
              <button onClick={() => update("joytel_enabled", !form.joytel_enabled)}
                className={`relative w-12 h-6 rounded-full transition ${form.joytel_enabled ? "bg-blue-500" : "bg-gray-300"}`}>
                <span className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-all ${form.joytel_enabled ? "left-6" : "left-0.5"}`} />
              </button>
            </div>
            {form.joytel_enabled && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>JoyTel Product Code</Label>
                  <button type="button" onClick={() => setShowCatalog(true)} className="text-xs text-blue-600 mb-1">Browse JoyTel catalog</button>
                  <Input value={form.joytel_product_code} onChange={e => update("joytel_product_code", e.target.value)} placeholder="e.g. ESIM-GLOBAL-5GB" />
                </div>
                <div>
                  <Label>Type</Label>
                  <select value={form.joytel_type} onChange={e => update("joytel_type", Number(e.target.value))}
                    className="w-full h-10 px-3 border border-gray-200 rounded-lg">
                    <option value={3}>eSIM</option>
                    <option value={1}>Physical SIM</option>
                    <option value={9}>JOY SIM recharge (needs SIM number)</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <Label>Warehouse</Label>
                  <Input value={form.joytel_warehouse} onChange={e => update("joytel_warehouse", e.target.value)} placeholder="Leave empty (JoyTel default)" />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100 sticky bottom-0 bg-white">
          {isEditing ? (
            <button onClick={handleDelete} disabled={saving} className="text-red-500 hover:text-red-600 text-sm font-medium flex items-center gap-1">
              <Trash2 className="w-4 h-4" /> Delete
            </button>
          ) : <div />}
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose} className="border-gray-200">Cancel</Button>
            <Button onClick={handleSave} disabled={saving} className="bg-orange-500 hover:bg-orange-600 text-white">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              {isEditing ? "Save Changes" : "Add Product"}
            </Button>
          </div>
        </div>
      </motion.div>
      {showCatalog && <JoytelCatalogPicker mode="pick" onClose={() => setShowCatalog(false)} onPick={applyCatalog} />}
    </motion.div>
  );
}
