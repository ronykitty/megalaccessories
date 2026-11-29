import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Heart,
  Menu,
  MessageCircle,
  PackageCheck,
  Search,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { LOGO_FULL_TRANSPARENT, LOGO_HORIZONTAL } from '../../data/seedData';
import type { Product, ProductCategory } from '../../types';
import { formatBDT, formatDateShort, formatWhatsAppHref, trackMarketingEvent } from '../../utils/format';
import { CartDrawer } from './CartDrawer';
import { OrderTrackerModal } from './OrderTrackerModal';
import { ProductDetailModal } from './ProductDetailModal';
import { ProductImage } from './ProductImage';

interface StorefrontPageProps {
  initialTrackCode?: string;
}

const CATEGORIES: Array<'All' | ProductCategory> = [
  'All',
  'Auto Battery Casings',
  'Trays & Covers',
  'Industrial Plastics',
  'Custom Molded Parts',
];

export const StorefrontPage: React.FC<StorefrontPageProps> = ({
  initialTrackCode = '',
}) => {
  const { products, reviews, cart, wishlist, toggleWishlist, addToCart, settings } = useStore();

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | ProductCategory>('All');
  const [selectedSubCategory, setSelectedSubCategory] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');
  const [onlyWishlist, setOnlyWishlist] = useState(false);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [bagOpen, setBagOpen] = useState(false);
  const [trackerOpen, setTrackerOpen] = useState(Boolean(initialTrackCode));
  const [trackerCode, setTrackerCode] = useState(initialTrackCode);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [addedToast, setAddedToast] = useState('');

  const activeProducts = useMemo(() => products.filter((p) => p.active), [products]);

  const subCategories = useMemo(() => {
    const relevant =
      selectedCategory === 'All'
        ? activeProducts
        : activeProducts.filter((p) => p.category === selectedCategory);
    return ['All', ...Array.from(new Set(relevant.map((p) => p.subCategory).filter(Boolean)))];
  }, [activeProducts, selectedCategory]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = activeProducts.filter((p) => {
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (selectedSubCategory !== 'All' && p.subCategory !== selectedSubCategory) return false;
      if (onlyWishlist && !wishlist.includes(p.id)) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.nameBn.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.capacitySize.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.grade.toLowerCase().includes(q)
      );
    });

    if (sortBy === 'price_asc') {
      list = [...list].sort((a, b) => a.retailPrice - b.retailPrice);
    } else if (sortBy === 'price_desc') {
      list = [...list].sort((a, b) => b.retailPrice - a.retailPrice);
    } else {
      list = [...list].sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
    }
    return list;
  }, [activeProducts, onlyWishlist, search, selectedCategory, selectedSubCategory, sortBy, wishlist]);

  const bagCount = cart.reduce((s, l) => s + l.qty, 0);
  const discountRate = settings.globalDiscountPercent > 0 ? settings.globalDiscountPercent / 100 : 0;

  const handleQuickAdd = (product: Product) => {
    addToCart(product.id, product.colors[0] || 'Standard', 1);
    trackMarketingEvent(
      'AddToCart',
      { content_name: product.name, content_ids: [product.sku], value: product.retailPrice, currency: 'BDT' },
      settings.gtmId,
      settings.metaPixelId
    );
    setAddedToast(`${product.name} ব্যাগে যুক্ত হয়েছে`);
    setTimeout(() => setAddedToast(''), 2400);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {settings.globalDiscountPercent > 0 && (
        <div className="bg-blue-950 text-slate-100 text-xs py-2 px-4 text-center">
          <span>
            বিশেষ ছাড়: {settings.globalDiscountPercent}% ডিসকাউন্ট · সারাদেশে ট্রান্সপোর্ট ও কুরিয়ার ডেলিভারি সুবিধা
          </span>
        </div>
      )}

      {/* Top Navigation */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
          <a href="/" className="flex items-center shrink-0">
            <img
              src={LOGO_HORIZONTAL}
              alt="Megal Accessories"
              className="h-9 sm:h-10 w-auto object-contain"
            />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a
              href="#catalog"
              className="hover:text-blue-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              প্রোডাক্ট ক্যাটালগ
            </a>
            <a
              href="#wholesale"
              className="hover:text-blue-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              পাইকারি ও ডিলার
            </a>
            <button
              type="button"
              onClick={() => {
                setTrackerCode('');
                setTrackerOpen(true);
              }}
              className="hover:text-blue-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              অর্ডার ট্র্যাক
            </button>
            <a
              href="#reviews"
              className="hover:text-blue-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              রিভিউ
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setBagOpen(true)}
              className="h-10 px-4 bg-blue-900 hover:bg-blue-950 text-white text-sm font-semibold rounded-lg flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>অর্ডার ব্যাগ</span>
              <span className="font-mono tabular-nums">({bagCount})</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="মেনু"
              className="md:hidden w-10 h-10 flex items-center justify-center rounded-lg border border-slate-200 text-slate-700"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 flex flex-col gap-2 text-sm font-medium text-slate-700">
            <a href="#catalog" onClick={() => setMobileMenuOpen(false)} className="py-2.5 border-b border-slate-100">
              প্রোডাক্ট ক্যাটালগ
            </a>
            <a href="#wholesale" onClick={() => setMobileMenuOpen(false)} className="py-2.5 border-b border-slate-100">
              পাইকারি ও ডিলার
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setTrackerOpen(true);
              }}
              className="py-2.5 text-left border-b border-slate-100"
            >
              অর্ডার ট্র্যাক
            </button>
            <a href="#reviews" onClick={() => setMobileMenuOpen(false)} className="py-2.5">
              রিভিউ
            </a>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 flex flex-col justify-center space-y-5">
                <p className="text-xs font-bold text-orange-600 tracking-wide uppercase">
                  {settings.motto} · ESTD. 2012
                </p>
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-blue-950 text-balance leading-[1.16]">
                  অটো ব্যাটারি ক্যাসিং ও ইন্ডাস্ট্রিয়াল প্লাস্টিক উৎপাদনকারী প্রতিষ্ঠান
                </h1>
                <p className="text-base text-slate-600 max-w-2xl leading-relaxed">
                  মেগাল এক্সেসরিজ (Megal Accessories) নিজস্ব কারখানায় অত্যাধুনিক প্রযুক্তিতে তৈরি করে অ্যাসিড-প্রতিরোধী ডাবল ক্যাসিং, সিঙ্গেল ক্যাসিং, ৭ ইঞ্চি ৩ কোয়ার্টার ও ৪ ইঞ্চি ট্রে। সারাদেশের ৬৪ জেলায় দ্রুত ট্রান্সপোর্ট ও কুরিয়ারে ডেলিভারি।
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a
                    href="#catalog"
                    className="h-11 px-6 bg-blue-900 hover:bg-blue-950 text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center transition-colors whitespace-nowrap"
                  >
                    প্রোডাক্ট দেখুন
                  </a>
                  <button
                    type="button"
                    onClick={() => setTrackerOpen(true)}
                    className="h-11 px-5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-sm font-semibold rounded-lg inline-flex items-center justify-center transition-colors whitespace-nowrap"
                  >
                    চালান / অর্ডার ট্র্যাক করুন
                  </button>
                </div>
              </div>

              <div className="lg:col-span-5 flex items-center justify-center bg-slate-50 rounded-2xl border border-slate-200 p-8">
                <img
                  src={LOGO_FULL_TRANSPARENT}
                  alt="Megal Accessories — All Kinds of Auto Parts Manufacturing"
                  className="max-h-72 w-auto object-contain"
                />
              </div>
            </div>

            {/* Trust Bar */}
            <div className="mt-8 pt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-blue-900 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">উন্নত প্রযুক্তি ও টেকসই মান</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    অ্যাসিড ও তাপ-সহনশীল হাই-গ্রেড PP এবং ABS ম্যাটেরিয়ালে নিজস্ব ফ্যাক্টরিতে উৎপাদিত।
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <PackageCheck className="w-5 h-5 text-blue-900 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">পাইকারি ও সরাসরি ফ্যাক্টরি রেট</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    ডাবল ক্যাসিং (৳৯০), সিঙ্গেল (৳৪৬), ৭ ইঞ্চি (৳৩৫) ও ৪ ইঞ্চি ট্রে (৳১৮) — ডিলার ও কাস্টমার রেট।
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Truck className="w-5 h-5 text-blue-900 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">সারাদেশে দ্রুত ট্রান্সপোর্ট ডেলিভারি</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    ৬৪ জেলায় ট্রান্সপোর্ট বুকিং, কুরিয়ার ও ডিজিটাল ডেলিভারি চালান কপি সরবরাহ।
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Catalog Section */}
        <section id="catalog" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">প্রোডাক্ট ক্যাটালগ</h2>
              <p className="text-sm text-slate-600 mt-1">
                ক্যাসিং ও অটো পার্টস পছন্দ করুন, পরিমাণ দিয়ে সরাসরি অর্ডার করুন
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="নাম বা কোড লিখে খুঁজুন..."
                  className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-900"
                />
              </div>

              <select
                value={selectedSubCategory}
                onChange={(e) => setSelectedSubCategory(e.target.value)}
                className="h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-700"
              >
                {subCategories.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub === 'All' ? 'সব ধরন' : sub}
                  </option>
                ))}
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'featured' | 'price_asc' | 'price_desc')}
                className="h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-700"
              >
                <option value="featured">জনপ্রিয় আগে</option>
                <option value="price_asc">দাম: কম থেকে বেশি</option>
                <option value="price_desc">দাম: বেশি থেকে কম</option>
              </select>

              <button
                type="button"
                onClick={() => setOnlyWishlist((v) => !v)}
                className={`h-10 px-3.5 text-sm font-medium rounded-lg border inline-flex items-center gap-1.5 whitespace-nowrap ${
                  onlyWishlist
                    ? 'border-rose-300 bg-rose-50 text-rose-700'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Heart className={`w-4 h-4 ${onlyWishlist ? 'fill-current' : ''}`} />
                <span>পছন্দ ({wishlist.length})</span>
              </button>
            </div>
          </div>

          {/* Category Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-2">
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat);
                    setSelectedSubCategory('All');
                  }}
                  className={`h-10 px-3.5 text-xs sm:text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-blue-950 text-white border-blue-950'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {cat === 'All' ? 'সকল পণ্য' : cat}
                </button>
              );
            })}
          </div>

          {filteredProducts.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
              <p className="text-base font-semibold text-slate-900">কোনো পণ্য পাওয়া যায়নি</p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setSelectedCategory('All');
                  setSelectedSubCategory('All');
                  setOnlyWishlist(false);
                }}
                className="mt-4 h-10 px-4 bg-blue-900 text-white text-sm font-medium rounded-lg"
              >
                সব পণ্য দেখুন
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {filteredProducts.map((product) => {
                const isWishlisted = wishlist.includes(product.id);
                const discountedRetail = Math.round(product.retailPrice * (1 - discountRate));

                return (
                  <article
                    key={product.id}
                    className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between hover:border-blue-300 hover:shadow-md transition-all duration-200"
                  >
                    <div>
                      <div
                        onClick={() => setSelectedProduct(product)}
                        className="relative aspect-square bg-slate-50 overflow-hidden cursor-pointer border-b border-slate-100 p-4 flex items-center justify-center"
                      >
                        <ProductImage
                          src={product.imageUrl}
                          alt={product.name}
                          className="w-full h-full object-contain group-hover:scale-[1.03] transition-transform duration-300"
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleWishlist(product.id);
                          }}
                          aria-label="পছন্দের তালিকায় রাখুন"
                          className={`absolute top-3 right-3 w-9 h-9 rounded-lg border flex items-center justify-center bg-white/95 transition-colors ${
                            isWishlisted
                              ? 'border-rose-300 text-rose-600'
                              : 'border-slate-200 text-slate-500 hover:text-slate-900'
                          }`}
                        >
                          <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
                        </button>
                      </div>

                      <div className="p-4">
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 truncate">
                          <span className="font-mono">{product.sku}</span>
                          <span>·</span>
                          <span>{product.grade}</span>
                        </div>
                        <h3
                          onClick={() => setSelectedProduct(product)}
                          className="mt-1.5 text-base font-bold text-slate-900 leading-snug cursor-pointer hover:text-blue-900"
                        >
                          {product.name}
                        </h3>
                        <p className="text-xs text-slate-500 mt-1 line-clamp-2">{product.nameBn}</p>
                        <p className="mt-2 text-[11px] text-slate-600">
                          কালার: {product.colors.join(', ')}
                        </p>
                      </div>
                    </div>

                    <div className="px-4 pb-4 pt-3 border-t border-slate-100 space-y-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <div>
                          <span className="text-xl font-bold font-mono tabular-nums text-blue-950">
                            {formatBDT(discountedRetail)}
                          </span>
                          <span className="text-[11px] text-slate-500 ml-1">
                            / {product.unitType}
                          </span>
                        </div>
                        <span
                          className={`text-[11px] font-semibold ${
                            product.stockQty > 0 ? 'text-emerald-700' : 'text-rose-600'
                          }`}
                        >
                          {product.stockQty > 0 ? 'সরবরাহ সচল' : 'স্টক শেষ'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={product.stockQty <= 0}
                          onClick={() => handleQuickAdd(product)}
                          className="flex-1 h-9 px-3 bg-blue-900 hover:bg-blue-950 disabled:bg-slate-300 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
                        >
                          {product.stockQty > 0 ? 'ব্যাগে যোগ করুন' : 'স্টক শেষ'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedProduct(product)}
                          className="h-9 px-3 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-medium rounded-lg transition-colors whitespace-nowrap"
                        >
                          বিস্তারিত
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Wholesale Section */}
        <section id="wholesale" className="bg-white border-y border-slate-200 py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <p className="text-xs font-bold text-orange-600 uppercase">
                সারাদেশে পাইকারি ও ফ্যাক্টরি সাপ্লাই
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 text-balance">
                অটো পার্টস ডিলার, ব্যাটারি অ্যাসেম্বলার ও ব্যবসায়ীদের বিশ্বস্ত ঠিকানা
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
                প্রতিটি অর্ডারের সাথে দেওয়া হয় মেগাল এক্সেসরিজ-এর অফিসিয়াল ডেলিভারি চালান ও ট্রান্সপোর্ট রসিদ। নিয়মিত পাইকারি ক্রেতাদের জন্য রয়েছে বাকি খাতা ও বিশেষ কাস্টম রেট সুবিধা।
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                {[
                  { label: 'ডেলিভারি এলাকা', val: 'সারাদেশ (৬৪ জেলা)' },
                  { label: 'অভিজ্ঞতা', val: '২০১২ থেকে সচল' },
                  { label: 'চালান সিস্টেম', val: 'A4 ও থার্মাল' },
                  { label: 'সরবরাহ মাধ্যম', val: 'ট্রাক / ট্রান্সপোর্ট' },
                ].map((item) => (
                  <div key={item.label} className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                    <span className="text-[11px] text-slate-500 block">{item.label}</span>
                    <span className="text-xs font-bold text-slate-900 mt-0.5 block">{item.val}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900">সরাসরি অর্ডার ও হোলসেল ডেস্ক</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                বড় লটের অর্ডার, কাস্টম মোল্ড বা ডিলার রেটের জন্য আমাদের ফ্যাক্টরি ডেস্কে সরাসরি যোগাযোগ করুন।
              </p>
              <div className="text-sm space-y-1.5 font-mono text-slate-800">
                <div>অর্ডার ও ম্যানেজার ডেস্ক: {settings.managerPhone}</div>
                <div>অফিস / মালিক: {settings.phone}</div>
                <div>bKash / Nagad: {settings.bkashNumber}</div>
              </div>
              <a
                href={formatWhatsAppHref(
                  settings.whatsapp || settings.managerPhone || '8801732749302',
                  'আসসালামু আলাইকুম মেগাল এক্সেসরিজ, আমি ক্যাসিং ও অটো পার্টসের পাইকারি রেট জানতে চাই।'
                )}
                target="_blank"
                rel="noreferrer"
                className="w-full h-11 bg-blue-900 hover:bg-blue-950 text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp-এ যোগাযোগ করুন
              </a>
            </div>
          </div>
        </section>

        {/* Reviews */}
        <section id="reviews" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">ক্রেতা ও ডিলারদের মতামত</h2>
            <p className="text-sm text-slate-600 mt-1">
              সারাদেশের ব্যাটারি হাউস ও অটো পার্টস ব্যবসায়ীদের অভিজ্ঞতা
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {reviews.slice(0, 6).map((rev) => {
              const prod = products.find((p) => p.id === rev.productId);
              return (
                <div
                  key={rev.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-900">{rev.customerName}</span>
                      <span className="text-amber-600 flex items-center gap-0.5 font-mono font-semibold">
                        <Star className="w-3.5 h-3.5 fill-current" /> {rev.rating}.0
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {rev.location} · {prod?.name ?? 'মেগাল প্রোডাক্ট'}
                    </p>
                    <p className="mt-3 text-sm text-slate-700 leading-relaxed">“{rev.comment}”</p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                    <span className="flex items-center gap-1 text-emerald-700 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      যাচাইকৃত ক্রেতা
                    </span>
                    <span>{formatDateShort(rev.createdAt)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div>
              <img
                src={LOGO_HORIZONTAL}
                alt="Megal Accessories"
                className="h-10 w-auto object-contain mb-2"
              />
              <p className="text-xs font-semibold text-orange-700">{settings.motto}</p>
              <p className="text-xs text-slate-600 mt-2.5 leading-relaxed">
                ঠিকানা: {settings.chawkAddress}
                <br />
                ম্যানেজার: <span className="font-mono text-slate-900">{settings.managerPhone}</span> · অফিস:{' '}
                <span className="font-mono text-slate-900">{settings.phone}</span>
              </p>
            </div>

            <div className="text-xs text-slate-600 space-y-2">
              <p className="font-semibold text-slate-900 text-sm">হটলাইন ও ডেলিভারি</p>
              <p>
                অর্ডার হেল্পলাইন (ম্যানেজার):{' '}
                <span className="font-mono text-slate-900 font-semibold">
                  {settings.managerPhone}
                </span>
              </p>
              <p>
                ঢাকার ভেতরে:{' '}
                <span className="font-mono">
                  {settings.insideDhakaFee > 0 ? formatBDT(settings.insideDhakaFee) : 'অর্ডার অনুযায়ী'}
                </span>
              </p>
              <p>
                সারাদেশে ট্রান্সপোর্ট:{' '}
                <span className="font-mono">
                  {settings.transportBookingFee > 0
                    ? formatBDT(settings.transportBookingFee)
                    : 'অর্ডার অনুযায়ী'}
                </span>
              </p>
            </div>

            <div className="text-xs text-slate-600 space-y-2.5">
              <p className="font-semibold text-slate-900 text-sm">যোগাযোগ ও সোশ্যাল</p>
              <div className="flex flex-wrap gap-4">
                <a href={settings.facebookUrl} target="_blank" rel="noreferrer" className="hover:text-slate-900 underline underline-offset-4">
                  Facebook
                </a>
                <a href={settings.instagramUrl} target="_blank" rel="noreferrer" className="hover:text-slate-900 underline underline-offset-4">
                  Instagram
                </a>
                <a
                  href={formatWhatsAppHref(
                    settings.whatsapp || settings.managerPhone || '8801732749302'
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-slate-900 underline underline-offset-4"
                >
                  WhatsApp
                </a>
              </div>
              <p className="text-[11px] text-slate-500 pt-1">
                সকল পণ্য ১০০% অরিজিনাল ও ভার্জিন গ্রেড ম্যাটেরিয়ালে প্রস্তুত।
              </p>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
            <span>
              © {new Date().getFullYear()} {settings.shopName} ({settings.shopNameBn}). সর্বস্বত্ব সংরক্ষিত।
            </span>
            <span>সকল মূল্য বাংলাদেশী টাকায় (৳ BDT)</span>
          </div>
        </div>
      </footer>

      {addedToast && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-3 rounded-lg shadow-lg flex items-center gap-3">
          <span>{addedToast}</span>
          <button
            type="button"
            onClick={() => setBagOpen(true)}
            className="text-orange-300 font-semibold hover:underline"
          >
            ব্যাগ দেখুন
          </button>
        </div>
      )}

      <ProductDetailModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onAddedToBag={() => setBagOpen(true)}
      />
      <CartDrawer
        open={bagOpen}
        onClose={() => setBagOpen(false)}
        onTrackOrder={(code) => {
          setTrackerCode(code);
          setTrackerOpen(true);
        }}
      />
      <OrderTrackerModal
        open={trackerOpen}
        initialQuery={trackerCode}
        onClose={() => setTrackerOpen(false)}
      />
    </div>
  );
};
