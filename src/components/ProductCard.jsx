import React from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ShoppingCart, Zap, Smartphone, Signal, Star, Pencil, GripVertical, Radio, Sparkles, Check } from "lucide-react";
import { useCart } from "../lib/CartContext";
import {
  money, SHOP_CATEGORIES, DEFAULT_PRODUCT_IMAGE,
  getProductRating, getProductReviewCount, getProductBadge, getDiscountPercent, getFinalPrice, getResellerPrice,
  productCategory, joytelBadgeLabel, joytelTypeName, brandText,
} from "../lib/helpers";

// Cards show the country/product only, without the "JOY SIM Recharge" prefix.
function cardName(name) {
  return brandText(name)
    .replace(/joy\s*sim\s*recharge/gi, "")
    .replace(/\s*[-–—]\s*$/, "")
    .replace(/^\s*[-–—]\s*/, "")
    .replace(/\s{2,}/g, " ")
    .trim() || brandText(name);
}

function StarRating({ rating, count }) {
  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map(i => (
        <Star key={i} className={`w-3.5 h-3.5 ${i <= Math.round(rating) ? "text-yellow-400 fill-yellow-400" : "text-gray-200"}`} />
      ))}
      <span className="text-xs text-gray-500 ml-1">{rating.toFixed(1)} ({count.toLocaleString()})</span>
    </div>
  );
}

const CATEGORY_ICONS = { load: Zap, sim: Smartphone, esim: Signal };

/**
 * Shared horizontal (rectangle) product card used by every product grid:
 * shop home, member shop and related products.
 */
export default function ProductCard({
  product,
  adjustments,
  priceOverrides = null,
  linkQuery = "",
  index = 0,
  canManage = false,
  showJoytelBadge = false,
  showJoytelDetails = false,
  showRating = true,
  showDescription = false,
  canReorder = false,
  onEdit,
  onAddToCart,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  draggedId,
  dragOverId,
}) {
  const nav = useNavigate();
  const { cart } = useCart();
  const inCart = cart.some(i => i.id === product.id);
  const isAvailable = product.is_active !== false;
  const isBestSeller = getProductBadge(product) === "best_seller";
  const discount = getDiscountPercent(product);
  const finalPrice = getResellerPrice(product, adjustments, priceOverrides);
  const category = SHOP_CATEGORIES.find(c => c.id === productCategory(product));
  const CategoryIcon = category ? CATEGORY_ICONS[category.id] : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.03 }}
      draggable={canReorder}
      onDragStart={canReorder ? (e) => onDragStart(e, product.id) : undefined}
      onDragOver={canReorder ? (e) => onDragOver(e, product.id) : undefined}
      onDrop={canReorder ? (e) => onDrop(e, product.id) : undefined}
      onDragEnd={canReorder ? onDragEnd : undefined}
      onClick={() => { if (isAvailable && onAddToCart) onAddToCart(product); }}
      className={`group relative flex h-full flex-col overflow-hidden rounded-2xl border bg-white shadow-[0_1px_2px_rgba(16,24,40,0.05)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg
        ${dragOverId === product.id ? "border-amber-500 ring-2 ring-amber-300" : "border-gray-200 hover:border-gray-300"}
        ${draggedId === product.id ? "opacity-40" : ""}
        ${canReorder ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"}`}
    >
      {!isAvailable && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/40 pointer-events-none">
          <span className="text-white font-extrabold text-sm bg-red-600 px-3 py-1 rounded-lg shadow-lg rotate-12">NOT AVAILABLE</span>
        </div>
      )}

      {/* Best Choice ribbon */}
      {isBestSeller && (
        <div className="flex items-center justify-center gap-1.5 bg-gray-900 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-white">
          <Sparkles className="w-3 h-3" /> Best Choice
        </div>
      )}

      <div className="flex flex-1 items-stretch gap-3 p-3 sm:p-3.5">
        {/* Thumbnail */}
        <div
          role="link"
          aria-label={`View ${product.name}`}
          title="View product"
          onClick={(e) => { e.stopPropagation(); nav(`/Products/${product.id}${linkQuery}`); }}
          className="relative h-20 w-20 shrink-0 cursor-pointer overflow-hidden rounded-xl bg-white ring-1 ring-gray-100 sm:h-24 sm:w-24"
        >
          <img
            src={product.image_url || DEFAULT_PRODUCT_IMAGE}
            alt={product.name}
            className={`h-full w-full transition-transform duration-500 group-hover:scale-105 ${product.image_url ? "object-cover" : "object-contain p-2"}`}
          />
          {canManage && (
            <div className="absolute right-0.5 top-0.5 z-20 flex gap-0.5 opacity-0 transition group-hover:opacity-100">
              {canReorder && (
                <div className="rounded-md bg-white/90 p-1 shadow-sm cursor-grab">
                  <GripVertical className="w-3 h-3 text-gray-500" />
                </div>
              )}
              <button
                aria-label="Edit product"
                onClick={(e) => { e.stopPropagation(); onEdit(product); }}
                className="rounded-md bg-white/90 p-1 shadow-sm hover:bg-white"
              >
                <Pencil className="w-3 h-3 text-gray-600" />
              </button>
            </div>
          )}
        </div>

        {/* Details */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-center gap-1.5">
            <p className="line-clamp-2 break-words text-sm font-bold text-gray-900 sm:text-[15px]">{cardName(product.name)}</p>
            {showJoytelBadge && product.joytel_enabled && (
              <span className="inline-flex flex-shrink-0 items-center gap-0.5 rounded-full bg-blue-50 px-2 py-0.5 text-[9px] font-bold text-blue-700 ring-1 ring-blue-100">
                <Radio className="w-2.5 h-2.5" /> Konect {joytelBadgeLabel(product)}
              </span>
            )}
          </div>

          {inCart && (
            <span className="mt-1 inline-flex w-fit items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700 ring-1 ring-emerald-200">
              <Check className="h-3 w-3" /> Added to Cart
            </span>
          )}

          {showDescription && (
            <p className="mt-0.5 line-clamp-2 text-xs text-gray-500">{product.description || product.network}</p>
          )}

          {showRating && (
            <div className="mt-1"><StarRating rating={getProductRating(product)} count={getProductReviewCount(product)} /></div>
          )}

          {showJoytelDetails && product.joytel_enabled && (
            <div className="mt-1 space-y-0.5">
              {product.joytel_product_code && <p className="text-[10px] font-medium text-blue-600">Code: {product.joytel_product_code}</p>}
              <p className="text-[10px] text-gray-400">{joytelTypeName(product)}{product.joytel_warehouse ? ` · ${product.joytel_warehouse}` : ""}</p>
            </div>
          )}

          {(category || discount > 0) && (
            <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-2">
              {category && (
                <span className="inline-flex w-fit items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-amber-100">
                  {CategoryIcon && <CategoryIcon className="w-3 h-3" />} {category.label}
                </span>
              )}
              {discount > 0 && (
                <span className="inline-flex w-fit items-center rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-600 ring-1 ring-red-100">-{discount}%</span>
              )}
            </div>
          )}
        </div>

        {/* Price + action */}
        <div className="flex shrink-0 flex-col items-end justify-between gap-2">
          <div className="text-right">
            <p className="text-xl font-extrabold tracking-tight text-gray-900 sm:text-2xl">{money(finalPrice)}</p>
            {product.discount_percent > 0 ? (
              <span className="text-[11px] text-gray-400 line-through">{money(product.price)}</span>
            ) : product.load_amount ? (
              <span className="text-[11px] text-gray-400 line-through">₱{product.load_amount}</span>
            ) : null}
          </div>
          {onAddToCart && (
            <button
              aria-label="Add to cart"
              disabled={!isAvailable}
              onClick={(e) => { e.stopPropagation(); onAddToCart(product); }}
              className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full shadow-md transition-all duration-200
                ${isAvailable ? "bg-emerald-600 text-white hover:scale-105 hover:bg-emerald-700" : "cursor-not-allowed bg-gray-200 text-gray-400"}`}
            >
              <ShoppingCart className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}
