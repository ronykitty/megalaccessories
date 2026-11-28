import React, { useState } from 'react';
import { Heart, Minus, Plus, ShoppingBag, Star, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type { Product } from '../../types';
import { formatBDT, formatDateShort } from '../../utils/format';
import { ProductImage } from './ProductImage';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
  onAddedToBag: () => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  onClose,
  onAddedToBag,
}) => {
  const { reviews, addReview, addToCart, wishlist, toggleWishlist, settings } = useStore();
  const [selectedColor, setSelectedColor] = useState<string>(product?.colors[0] ?? 'Standard');
  const [qtyInput, setQtyInput] = useState<string>('1');
  const qty = Math.max(1, Math.floor(Number(qtyInput) || 1));
  const [activeTab, setActiveTab] = useState<'specs' | 'reviews'>('specs');
  const [reviewName, setReviewName] = useState('');
  const [reviewLocation, setReviewLocation] = useState('Dhaka');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSaved, setReviewSaved] = useState(false);

  if (!product) return null;

  const productReviews = reviews.filter((r) => r.productId === product.id);
  const isWishlisted = wishlist.includes(product.id);
  const discountRate = settings.globalDiscountPercent > 0 ? settings.globalDiscountPercent / 100 : 0;
  const retailAfterDiscount = Math.round(product.retailPrice * (1 - discountRate));
  const isWholesaleActive = qty >= product.minWholesaleQty;
  const activeUnitPrice = isWholesaleActive ? product.wholesalePrice : retailAfterDiscount;

  const handleAdd = () => {
    addToCart(product.id, selectedColor || product.colors[0] || 'Standard', qty);
    onClose();
    onAddedToBag();
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewName.trim() || !reviewComment.trim()) return;
    addReview({
      productId: product.id,
      customerName: reviewName.trim(),
      location: reviewLocation.trim() || 'Bangladesh',
      rating: reviewRating,
      comment: reviewComment.trim(),
      verifiedPurchase: true,
    });
    setReviewName('');
    setReviewComment('');
    setReviewSaved(true);
    setTimeout(() => setReviewSaved(false), 2500);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          aria-label="Close product details"
          className="absolute right-4 top-4 z-10 w-10 h-10 flex items-center justify-center rounded-lg bg-white/90 border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2">
          {/* Left Gallery */}
          <div className="bg-slate-50 border-b md:border-b-0 md:border-r border-slate-200 flex flex-col justify-between p-6">
            <div className="aspect-[4/3] w-full overflow-hidden rounded-lg bg-white border border-slate-200">
              <ProductImage
                src={product.imageUrl}
                alt={product.name}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 text-xs">
              <div className="bg-white border border-slate-200 rounded-lg p-3">
                <span className="block text-slate-500">Material Grade</span>
                <span className="font-semibold text-slate-900 mt-0.5 block">{product.grade}</span>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-3">
                <span className="block text-slate-500">Capacity / Size</span>
                <span className="font-semibold text-slate-900 mt-0.5 block">{product.capacitySize}</span>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-3">
                <span className="block text-slate-500">Pack Conversion</span>
                <span className="font-semibold text-slate-900 mt-0.5 block">
                  1 {product.unitType} ({product.packConversionQty} pcs)
                </span>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-3">
                <span className="block text-slate-500">Supply Status</span>
                <span
                  className={`font-semibold mt-0.5 block ${
                    product.stockQty > 0 ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  {product.stockQty > 0 ? 'Ready Supply' : 'Out of Stock'}
                </span>
              </div>
            </div>
          </div>

          {/* Right Purchase Module */}
          <div className="p-6 flex flex-col justify-between max-h-[85vh] overflow-y-auto">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500 pr-10">
                <span>{product.brand}</span>
                <span aria-hidden="true">·</span>
                <span>{product.category}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{product.sku}</span>
              </div>

              <h2 className="mt-2 text-xl sm:text-2xl font-bold text-slate-900 leading-snug">
                {product.name}
              </h2>
              {product.nameBn && (
                <p className="text-sm text-slate-600 mt-1">{product.nameBn}</p>
              )}

              {/* Pricing Tiers */}
              <div className="mt-5 p-4 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="flex items-baseline justify-between gap-4">
                  <div>
                    <span className="text-xs text-slate-500 block">
                      {isWholesaleActive ? 'Wholesale Tier Active' : `Retail Price / ${product.unitType}`}
                    </span>
                    <div className="flex items-baseline gap-2.5 mt-0.5">
                      <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                        {formatBDT(activeUnitPrice)}
                      </span>
                      {!isWholesaleActive && discountRate > 0 && (
                        <span className="text-sm font-mono tabular-nums text-slate-400 line-through">
                          {formatBDT(product.retailPrice)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-teal-700 font-medium block">
                      Wholesale ({product.minWholesaleQty}+ {product.unitType})
                    </span>
                    <span className="text-base font-semibold font-mono tabular-nums text-teal-800">
                      {formatBDT(product.wholesalePrice)} / {product.unitType}
                    </span>
                  </div>
                </div>
              </div>

              {/* Color Variants */}
              <div className="mt-5">
                <label className="text-xs font-medium text-slate-700 block mb-2">
                  Color Variant: <span className="text-slate-900 font-semibold">{selectedColor}</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {product.colors.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setSelectedColor(color)}
                      className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                        selectedColor === color
                          ? 'border-teal-700 bg-teal-50 text-teal-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      {color}
                    </button>
                  ))}
                </div>
              </div>

              {/* Qty + Actions */}
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <div className="flex items-center border border-slate-300 rounded-lg bg-white">
                  <button
                    type="button"
                    onClick={() => setQtyInput(String(Math.max(1, qty - 1)))}
                    aria-label="Decrease quantity"
                    className="w-10 h-11 flex items-center justify-center text-slate-600 hover:text-slate-900"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={999999}
                    value={qtyInput}
                    onChange={(e) => setQtyInput(e.target.value)}
                    onBlur={() =>
                      setQtyInput(String(Math.min(999999, Math.max(1, Number(qtyInput) || 1))))
                    }
                    className="w-16 text-center font-mono tabular-nums text-sm font-semibold text-slate-900 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setQtyInput(String(Math.min(999999, qty + 1)))}
                    aria-label="Increase quantity"
                    className="w-10 h-11 flex items-center justify-center text-slate-600 hover:text-slate-900"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={product.stockQty <= 0}
                  onClick={handleAdd}
                  className="flex-1 min-w-[160px] h-11 px-5 bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 text-white text-sm font-semibold rounded-lg flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <ShoppingBag className="w-4 h-4" />
                  {product.stockQty > 0
                    ? `Add to Bag · ${formatBDT(activeUnitPrice * qty)}`
                    : 'Out of Stock'}
                </button>

                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id)}
                  aria-label="Toggle wishlist"
                  className={`w-11 h-11 rounded-lg border flex items-center justify-center transition-colors ${
                    isWishlisted
                      ? 'border-rose-300 bg-rose-50 text-rose-600'
                      : 'border-slate-300 bg-white text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
                </button>
              </div>

              {qty < product.minWholesaleQty && (
                <button
                  type="button"
                  onClick={() => setQtyInput(String(product.minWholesaleQty))}
                  className="mt-2.5 text-xs font-medium text-teal-700 hover:text-teal-900 underline underline-offset-2"
                >
                  Switch to Wholesale Pack ({product.minWholesaleQty} {product.unitType} at{' '}
                  {formatBDT(product.wholesalePrice)}/{product.unitType})
                </button>
              )}

              {/* Tabs: Specifications vs Reviews */}
              <div className="mt-6 border-t border-slate-200 pt-4">
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
                  <button
                    type="button"
                    onClick={() => setActiveTab('specs')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      activeTab === 'specs'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Details & Grade
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('reviews')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      activeTab === 'reviews'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Customer Reviews ({productReviews.length})
                  </button>
                </div>

                {activeTab === 'specs' ? (
                  <div className="mt-4 text-sm text-slate-600 leading-relaxed space-y-2">
                    <p>{product.description}</p>
                    <p className="text-xs text-slate-500">
                      Sub-category: {product.subCategory} · Virgin food-safe batch tested for Bangladesh climate.
                    </p>
                  </div>
                ) : (
                  <div className="mt-4 space-y-4">
                    {productReviews.length === 0 ? (
                      <p className="text-xs text-slate-500">No reviews yet for this item. Be the first to review.</p>
                    ) : (
                      <div className="space-y-3">
                        {productReviews.map((rev) => (
                          <div key={rev.id} className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-semibold text-slate-900">
                                {rev.customerName} · {rev.location}
                              </span>
                              <span className="text-amber-600 flex items-center gap-0.5 font-mono">
                                <Star className="w-3.5 h-3.5 fill-current" /> {rev.rating}.0
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 mt-1.5">{rev.comment}</p>
                            <div className="mt-1.5 text-[11px] text-slate-400">
                              Verified Customer · {formatDateShort(rev.createdAt)}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <form onSubmit={handleReviewSubmit} className="pt-3 border-t border-slate-200 space-y-2.5">
                      <p className="text-xs font-semibold text-slate-800">Add Verified Review</p>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          required
                          placeholder="Your Name"
                          value={reviewName}
                          onChange={(e) => setReviewName(e.target.value)}
                          className="px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
                        />
                        <input
                          type="text"
                          placeholder="District / Area"
                          value={reviewLocation}
                          onChange={(e) => setReviewLocation(e.target.value)}
                          className="px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-600">Rating:</span>
                        {[1, 2, 3, 4, 5].map((num) => (
                          <button
                            key={num}
                            type="button"
                            onClick={() => setReviewRating(num)}
                            className={`p-1 ${num <= reviewRating ? 'text-amber-500' : 'text-slate-300'}`}
                          >
                            <Star className="w-4 h-4 fill-current" />
                          </button>
                        ))}
                      </div>
                      <textarea
                        required
                        rows={2}
                        placeholder="Share durability, plastic quality, or delivery feedback..."
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
                      />
                      <div className="flex items-center justify-between">
                        <button
                          type="submit"
                          className="px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 transition-colors"
                        >
                          Post Review
                        </button>
                        {reviewSaved && (
                          <span className="text-xs text-teal-700 font-medium">Review published</span>
                        )}
                      </div>
                    </form>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
