import { useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { getProductPricing, HandicraftProduct } from '../types';
import { ProductImage } from './ProductImage';

interface ProductDetailModalProps {
  product: HandicraftProduct | null;
  onClose: () => void;
  onAddToCart: (product: HandicraftProduct, quantity: number) => void;
  onFilterByArtisan: (artisanId: string) => void;
}

export function ProductDetailModal({
  product,
  onClose,
  onAddToCart,
  onFilterByArtisan,
}: ProductDetailModalProps) {
  const [quantity, setQuantity] = useState(1);

  if (!product) return null;

  const maxQty = Math.max(1, product.stock);
  const outOfStock = product.stock <= 0;

  const handleAdd = () => {
    if (outOfStock) return;
    onAddToCart(product, Math.min(quantity, product.stock));
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
    >
      <div className="bg-white border border-stone-200 rounded-xl max-w-4xl w-full overflow-hidden shadow-xl my-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200">
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <span>{product.category}</span>
            <span aria-hidden="true">·</span>
            <span>{product.originVillage}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product details"
            className="p-1.5 text-zinc-500 hover:text-zinc-900 rounded-lg hover:bg-stone-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid md:grid-cols-2 items-stretch">
          <div className="bg-[#F3F2EE] aspect-[4/3] md:aspect-auto md:min-h-[380px]">
            <ProductImage
              imageUrl={product.imageUrl}
              title={product.title}
              category={product.category}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              {(() => {
                const pricing = getProductPricing(product);
                return (
                  <div>
                    <h2
                      id="pdp-title"
                      className="font-display text-2xl font-semibold text-zinc-900 leading-snug"
                    >
                      {product.title}
                    </h2>
                    <div className="flex items-baseline gap-2.5 flex-wrap mt-2">
                      <span className="font-mono tabular-nums text-xl font-semibold text-[#1E3A5F]">
                        ₹{pricing.effectivePrice.toLocaleString('en-IN')}
                      </span>
                      {pricing.hasDiscount && (
                        <>
                          <span className="font-mono tabular-nums text-sm text-zinc-400 line-through">
                            ₹{pricing.originalPrice.toLocaleString('en-IN')}
                          </span>
                          <span className="text-xs font-medium text-emerald-700 tabular-nums">
                            {pricing.discountPercent}% off · Save ₹
                            {(pricing.originalPrice - pricing.effectivePrice).toLocaleString('en-IN')}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                );
              })()}

              <p className="text-sm text-zinc-600 leading-relaxed">
                {product.description}
              </p>

              <dl className="pt-4 border-t border-stone-200 space-y-2.5 text-xs">
                <div className="flex justify-between gap-4">
                  <dt className="text-zinc-500">Artisan Workshop</dt>
                  <dd className="text-right font-medium text-zinc-900">
                    <button
                      type="button"
                      onClick={() => {
                        onFilterByArtisan(product.artisanId);
                        onClose();
                      }}
                      className="text-[#1E3A5F] hover:underline"
                    >
                      {product.studioName}
                    </button>
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-zinc-500">Craftsperson</dt>
                  <dd className="text-right text-zinc-800">{product.artisanName}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-zinc-500">Materials</dt>
                  <dd className="text-right text-zinc-800 max-w-[230px]">
                    {product.materials}
                  </dd>
                </div>
                {product.dimensions && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-zinc-500">Dimensions</dt>
                    <dd className="text-right text-zinc-800">{product.dimensions}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-4">
                  <dt className="text-zinc-500">Availability</dt>
                  <dd className="text-right font-mono tabular-nums text-zinc-900">
                    {outOfStock ? 'Out of stock' : `${product.stock} ready to ship`}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="pt-4 border-t border-stone-200 flex items-center gap-3">
              <div className="inline-flex items-center border border-stone-200 rounded-lg">
                <button
                  type="button"
                  disabled={outOfStock || quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="p-2.5 text-zinc-600 hover:text-zinc-900 disabled:opacity-40"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-3 font-mono tabular-nums text-sm font-medium text-zinc-900">
                  {outOfStock ? 0 : quantity}
                </span>
                <button
                  type="button"
                  disabled={outOfStock || quantity >= maxQty}
                  onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                  aria-label="Increase quantity"
                  className="p-2.5 text-zinc-600 hover:text-zinc-900 disabled:opacity-40"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={outOfStock}
                onClick={handleAdd}
                className="flex-1 py-2.5 px-5 text-sm font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162C49] disabled:bg-stone-200 disabled:text-zinc-500 transition-colors"
              >
                {outOfStock ? 'Currently Sold Out' : 'Add to Bag'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
