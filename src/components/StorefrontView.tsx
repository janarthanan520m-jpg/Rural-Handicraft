import { useMemo, useState } from 'react';
import { ArrowRight, Search, SlidersHorizontal, X } from 'lucide-react';
import { User } from 'firebase/auth';
import { HERO_WORKSHOP_IMAGE } from '../data/seedCatalog';
import {
  CRAFT_CATEGORIES,
  CraftCategory,
  getProductPricing,
  HandicraftProduct,
  PRICE_FILTER_OPTIONS,
  PriceFilterCeiling,
  ViewMode,
} from '../types';
import { ProductImage } from './ProductImage';

interface StorefrontViewProps {
  products: HandicraftProduct[];
  loading: boolean;
  selectedArtisanFilter: string | null;
  onClearArtisanFilter: () => void;
  onSelectProduct: (product: HandicraftProduct) => void;
  onAddToCart: (product: HandicraftProduct, qty?: number) => void;
  onNavigate: (view: ViewMode) => void;
  currentUser: User | null;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function StorefrontView({
  products,
  loading,
  selectedArtisanFilter,
  onClearArtisanFilter,
  onSelectProduct,
  onAddToCart,
  onNavigate,
  currentUser,
  onSignIn,
  onSignOut,
}: StorefrontViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | CraftCategory>('All');
  const [maxPriceFilter, setMaxPriceFilter] = useState<PriceFilterCeiling>(500);
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');
  const [addedId, setAddedId] = useState<string | null>(null);

  const eligibleProducts = useMemo(
    () =>
      products.filter(
        (p) => p.status === 'available' && getProductPricing(p).effectivePrice < 500
      ),
    [products]
  );

  const visibleProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = eligibleProducts
      .filter((p) => getProductPricing(p).effectivePrice < maxPriceFilter)
      .filter((p) => (selectedCategory === 'All' ? true : p.category === selectedCategory))
      .filter((p) => (selectedArtisanFilter ? p.artisanId === selectedArtisanFilter : true))
      .filter((p) => {
        if (!q) return true;
        return (
          p.title.toLowerCase().includes(q) ||
          p.artisanName.toLowerCase().includes(q) ||
          p.studioName.toLowerCase().includes(q) ||
          p.originVillage.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.materials.toLowerCase().includes(q)
        );
      });

    if (sortBy === 'price-asc') {
      return [...filtered].sort(
        (a, b) => getProductPricing(a).effectivePrice - getProductPricing(b).effectivePrice
      );
    }
    if (sortBy === 'price-desc') {
      return [...filtered].sort(
        (a, b) => getProductPricing(b).effectivePrice - getProductPricing(a).effectivePrice
      );
    }
    return filtered;
  }, [
    eligibleProducts,
    maxPriceFilter,
    searchQuery,
    selectedCategory,
    selectedArtisanFilter,
    sortBy,
  ]);

  const handleQuickAdd = (product: HandicraftProduct) => {
    if (product.stock <= 0) return;
    onAddToCart(product, 1);
    setAddedId(product.id);
    window.setTimeout(() => {
      setAddedId((prev) => (prev === product.id ? null : prev));
    }, 1200);
  };

  const scrollToCatalog = () => {
    const el = document.getElementById('catalog-section');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div>
      {/* Section 1: Storefront Hero */}
      <section className="max-w-[1280px] mx-auto px-6 pt-8 pb-12">
        <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-between py-2">
            <div>
              <div className="flex items-center justify-between gap-4 mb-6">
                <p className="text-xs font-medium text-zinc-500">
                  Direct Rural Marketplace · Zero Middlemen
                </p>
                {currentUser ? (
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0"
                  >
                    Sign out ({currentUser.displayName?.split(' ')[0] || 'Account'})
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0"
                  >
                    Sign in with Google
                  </button>
                )}
              </div>

              <h1 className="font-display text-[clamp(2.25rem,3.6vw,3.4rem)] font-semibold leading-[1.08] tracking-tight text-zinc-900 text-balance mb-5">
                Handcrafted in village workshops, shipped directly to you.
              </h1>

              <p className="text-base text-zinc-600 leading-relaxed max-w-md mb-8">
                Browse authentic pottery, handloom textiles, cane basketry, woodcraft, and lost-wax brassware made by independent rural artisans across India.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={scrollToCatalog}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162C49] transition-colors duration-150 whitespace-nowrap shrink-0"
              >
                <span>Browse Handicrafts</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('artisan-portal')}
                className="text-sm font-medium text-zinc-800 hover:text-[#1E3A5F] underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Sell as an Artisan
              </button>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="relative w-full h-72 sm:h-96 lg:h-full min-h-[340px] rounded-xl overflow-hidden bg-[#EFECE5] border border-stone-200/80">
              <img
                src={HERO_WORKSHOP_IMAGE}
                alt="Rural artisan weaving split-bamboo baskets alongside clay vessels and indigo textiles in a sunlit village studio"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/75 via-black/35 to-transparent flex items-end p-6">
                <p className="text-xs sm:text-sm text-white/95 font-medium">
                  Every purchase credits 100% of craft value directly to the originating rural studio.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: 4-Column Impact & Craft Strip below Hero */}
        <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 border border-stone-200 rounded-xl bg-white divide-y lg:divide-y-0 lg:divide-x divide-stone-200">
          <div className="p-5">
            <p className="font-mono tabular-nums text-xl font-semibold text-zinc-900">100%</p>
            <p className="text-xs text-zinc-600 mt-1">Direct Artisan Earnings</p>
          </div>
          <div className="p-5">
            <p className="font-mono tabular-nums text-xl font-semibold text-zinc-900">
              {CRAFT_CATEGORIES.length} Traditions
            </p>
            <p className="text-xs text-zinc-600 mt-1">Pottery, Loom, Cane &amp; Brass</p>
          </div>
          <div className="p-5">
            <p className="font-mono tabular-nums text-xl font-semibold text-zinc-900">
              {eligibleProducts.length} Crafts
            </p>
            <p className="text-xs text-zinc-600 mt-1">All Priced Under ₹500</p>
          </div>
          <div className="p-5">
            <p className="font-mono tabular-nums text-xl font-semibold text-zinc-900">COD &amp; UPI</p>
            <p className="text-xs text-zinc-600 mt-1">Free Shipping Over ₹499</p>
          </div>
        </div>
      </section>

      {/* Section 3: Curated Handicraft Catalog */}
      <section
        id="catalog-section"
        className="max-w-[1280px] mx-auto px-6 py-12 border-t border-stone-200/80"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-zinc-900 tracking-tight">
              Handicraft Collection
            </h2>
            <p className="text-sm text-zinc-600 mt-1">
              Search by craft, natural material, artisan name, or village origin.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search crafts or villages..."
                aria-label="Search crafts or villages"
                className="w-full sm:w-64 pl-9 pr-4 py-2 text-sm bg-white border border-stone-200 rounded-lg text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>

            <div className="relative flex items-center">
              <SlidersHorizontal className="w-4 h-4 text-zinc-500 absolute left-3 pointer-events-none" />
              <select
                value={sortBy}
                onChange={(e) =>
                  setSortBy(e.target.value as 'featured' | 'price-asc' | 'price-desc')
                }
                aria-label="Sort products"
                className="pl-9 pr-8 py-2 text-sm bg-white border border-stone-200 rounded-lg text-zinc-800 focus:outline-none focus:border-[#1E3A5F]"
              >
                <option value="featured">Featured</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
              </select>
            </div>
          </div>
        </div>

        {/* Interactive Category & Price Filter Bars */}
        <div className="flex flex-col gap-3 mb-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div
              role="tablist"
              aria-label="Craft category filter"
              className="flex flex-wrap items-center gap-1.5 p-1 bg-[#EFECE5] rounded-lg"
            >
              {(['All', ...CRAFT_CATEGORIES] as const).map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white text-zinc-900 shadow-sm'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            {selectedArtisanFilter && (
              <button
                type="button"
                onClick={onClearArtisanFilter}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E3A5F] hover:underline"
              >
                <span>Showing selected artisan</span>
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-zinc-500 mr-1">Price:</span>
            <div
              role="tablist"
              aria-label="Maximum price filter"
              className="flex flex-wrap items-center gap-1.5 p-1 bg-[#EFECE5] rounded-lg"
            >
              {PRICE_FILTER_OPTIONS.map((option) => {
                const active = maxPriceFilter === option.maxPrice;
                return (
                  <button
                    key={option.maxPrice}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setMaxPriceFilter(option.maxPrice)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 tabular-nums ${
                      active
                        ? 'bg-white text-[#1E3A5F] shadow-sm'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Product Grid */}
        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="bg-white border border-stone-200 rounded-xl overflow-hidden animate-pulse"
              >
                <div className="aspect-[4/3] bg-stone-200" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-28 bg-stone-200 rounded" />
                  <div className="h-5 w-3/4 bg-stone-200 rounded" />
                  <div className="h-4 w-24 bg-stone-200 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : visibleProducts.length === 0 ? (
          <div className="bg-white border border-stone-200 rounded-xl p-12 text-center">
            <h3 className="font-display text-xl font-semibold text-zinc-900 mb-2">
              No handicrafts match your filters
            </h3>
            <p className="text-sm text-zinc-600 mb-5">
              Try clearing your search term, raising the price filter to Under ₹500, or switching back to all craft categories.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('All');
                setMaxPriceFilter(500);
                onClearArtisanFilter();
              }}
              className="px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162C49]"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {visibleProducts.map((product) => {
              const outOfStock = product.stock <= 0;
              const justAdded = addedId === product.id;

              return (
                <article
                  key={product.id}
                  className="group bg-white border border-stone-200 rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md"
                >
                  <button
                    type="button"
                    onClick={() => onSelectProduct(product)}
                    className="relative aspect-[4/3] w-full bg-[#F3F2EE] overflow-hidden text-left focus-visible:outline-2 focus-visible:outline-[#1E3A5F]"
                  >
                    <ProductImage
                      imageUrl={product.imageUrl}
                      title={product.title}
                      category={product.category}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </button>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-zinc-500 mb-1.5">
                        <span>{product.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{product.originVillage}</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectProduct(product)}
                        className="text-left focus-visible:outline-2 focus-visible:outline-[#1E3A5F]"
                      >
                        <h3 className="text-base font-semibold text-zinc-900 leading-snug group-hover:text-[#1E3A5F] transition-colors">
                          {product.title}
                        </h3>
                      </button>

                      <p className="text-xs text-zinc-500 mt-1.5">
                        By {product.artisanName} · {product.studioName}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-stone-100 flex items-center justify-between gap-3">
                      {(() => {
                        const pricing = getProductPricing(product);
                        return (
                          <div>
                            <div className="flex items-baseline gap-2 flex-wrap">
                              <span className="font-mono tabular-nums text-[15px] font-semibold text-zinc-900">
                                ₹{pricing.effectivePrice.toLocaleString('en-IN')}
                              </span>
                              {pricing.hasDiscount && (
                                <>
                                  <span className="font-mono tabular-nums text-xs text-zinc-400 line-through">
                                    ₹{pricing.originalPrice.toLocaleString('en-IN')}
                                  </span>
                                  <span className="text-[11px] font-medium text-emerald-700 tabular-nums">
                                    {pricing.discountPercent}% off
                                  </span>
                                </>
                              )}
                            </div>
                            <p className="text-[11px] text-zinc-500 tabular-nums mt-0.5">
                              {outOfStock ? 'Out of stock' : `${product.stock} in stock`}
                            </p>
                          </div>
                        );
                      })()}

                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={() => handleQuickAdd(product)}
                        className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 ${
                          outOfStock
                            ? 'bg-stone-100 text-zinc-400 cursor-not-allowed'
                            : justAdded
                              ? 'bg-emerald-700 text-white'
                              : 'bg-[#1E3A5F] text-white hover:bg-[#162C49]'
                        }`}
                      >
                        {outOfStock ? 'Sold Out' : justAdded ? 'Added' : 'Add to Bag'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 4: Craftsmanship & Direct Trade */}
      <section className="max-w-[1280px] mx-auto px-6 py-12 border-t border-stone-200/80">
        <div className="grid md:grid-cols-3 gap-8">
          <div>
            <h2 className="font-display text-2xl font-semibold text-zinc-900 text-balance">
              Preserving rural crafts by removing intermediary markups.
            </h2>
          </div>
          <div className="text-sm text-zinc-600 leading-relaxed space-y-3">
            <p>
              Traditional rural artisans often lose up to half of their retail value to regional middlemen and exhibition brokers. Karigar Collective connects village workshops directly with conscious buyers.
            </p>
          </div>
          <div className="text-sm text-zinc-600 leading-relaxed space-y-3">
            <p>
              Artisans manage their own catalog, pricing, and stock levels in real time through the Artisan Studio while customers enjoy transparent origin attribution and reliable order tracking.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('artisans')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1E3A5F] hover:underline"
            >
              <span>Meet the artisan workshops</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
