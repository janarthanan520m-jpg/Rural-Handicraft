import { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { CheckCircle2, Minus, Plus, Trash2, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { CartItem, getProductPricing, Order, UserProfile } from '../types';
import { ProductImage } from './ProductImage';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQty: (productId: string, qty: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
  currentUser: User | null;
  userProfile: UserProfile | null;
  onSignIn: () => Promise<void>;
  liveProductIds: Set<string>;
  onViewOrders: () => void;
}

export function CartDrawer({
  open,
  onClose,
  items,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  currentUser,
  userProfile,
  onSignIn,
  liveProductIds,
  onViewOrders,
}: CartDrawerProps) {
  const [step, setStep] = useState<'cart' | 'checkout' | 'confirmed'>('cart');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'upi'>('cod');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (userProfile) {
      setCustomerName((prev) => prev || userProfile.displayName || '');
      setPhone((prev) => prev || userProfile.phone || '');
      setAddress((prev) => prev || userProfile.address || '');
      setCity((prev) => prev || userProfile.city || '');
      setPostalCode((prev) => prev || userProfile.postalCode || '');
    } else if (currentUser) {
      setCustomerName((prev) => prev || currentUser.displayName || '');
    }
  }, [userProfile, currentUser]);

  if (!open) return null;

  const subtotal = items.reduce(
    (sum, item) => sum + getProductPricing(item.product).effectivePrice * item.quantity,
    0
  );
  const freeShippingThreshold = 499;
  const shippingFee = subtotal === 0 || subtotal >= freeShippingThreshold ? 0 : 49;
  const totalAmount = subtotal + shippingFee;

  const handleClose = () => {
    if (step === 'confirmed') {
      setStep('cart');
      setConfirmedOrder(null);
    }
    setFormError('');
    onClose();
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!currentUser) {
      setFormError('Please sign in with Google to place and track your order.');
      return;
    }

    const trimmedName = customerName.trim().slice(0, 100);
    const trimmedPhone = phone.trim().slice(0, 20);
    const trimmedAddress = address.trim().slice(0, 240);
    const trimmedCity = city.trim().slice(0, 80);
    const trimmedPostal = postalCode.trim().slice(0, 20);

    if (trimmedName.length < 2) {
      setFormError('Enter your full name (at least 2 characters).');
      return;
    }
    if (trimmedPhone.length < 6) {
      setFormError('Enter a valid contact phone number.');
      return;
    }
    if (trimmedAddress.length < 5) {
      setFormError('Enter your complete delivery street address.');
      return;
    }
    if (trimmedCity.length < 2 || trimmedPostal.length < 4) {
      setFormError('Enter both your city and postal code.');
      return;
    }
    if (items.length === 0 || items.length > 20) {
      setFormError('Your bag must contain between 1 and 20 items.');
      return;
    }

    setSubmitting(true);
    const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const artisanIds = Array.from(new Set(items.map((i) => i.product.artisanId))).slice(0, 20);
    const orderItems = items.map((i) => ({
      productId: i.product.id,
      title: i.product.title.slice(0, 120),
      artisanId: i.product.artisanId,
      artisanName: i.product.artisanName.slice(0, 80),
      price: getProductPricing(i.product).effectivePrice,
      quantity: i.quantity,
      imageUrl: i.product.imageUrl,
    }));

    const orderPayload: Order = {
      id: orderId,
      customerId: currentUser.uid,
      customerName: trimmedName,
      customerEmail: (currentUser.email || 'customer@example.com').slice(0, 160),
      phone: trimmedPhone,
      address: trimmedAddress,
      city: trimmedCity,
      postalCode: trimmedPostal,
      paymentMethod,
      items: orderItems,
      artisanIds,
      totalAmount,
      status: 'placed',
    };

    try {
      const batch = writeBatch(db);
      const orderRef = doc(db, 'orders', orderId);
      batch.set(orderRef, {
        ...orderPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Decrement stock for live Firestore products
      for (const item of items) {
        if (liveProductIds.has(item.product.id) && !item.product.isStarterSeed) {
          const nextStock = Math.max(0, item.product.stock - item.quantity);
          if (nextStock < item.product.stock) {
            batch.update(doc(db, 'products', item.product.id), {
              stock: nextStock,
              updatedAt: serverTimestamp(),
            });
          }
        }
      }

      // Update user's saved shipping details if profile exists
      if (userProfile) {
        batch.update(doc(db, 'users', currentUser.uid), {
          displayName: trimmedName,
          phone: trimmedPhone,
          address: trimmedAddress,
          city: trimmedCity,
          postalCode: trimmedPostal,
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      setConfirmedOrder(orderPayload);
      onClearCart();
      setStep('confirmed');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `orders/${orderId}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag"
    >
      <div className="bg-[#FAF9F6] w-full max-w-md h-full flex flex-col border-l border-stone-200 shadow-2xl">
        {/* Header */}
        <div className="px-6 py-4 bg-white border-b border-stone-200 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-zinc-900">
              {step === 'cart'
                ? 'Shopping Bag'
                : step === 'checkout'
                  ? 'Delivery & Payment'
                  : 'Order Confirmed'}
            </h2>
            <p className="text-xs text-zinc-500">
              {step === 'cart'
                ? `${items.reduce((s, i) => s + i.quantity, 0)} items selected`
                : step === 'checkout'
                  ? 'Direct workshop dispatch'
                  : 'Thank you for supporting rural artisans'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close bag"
            className="p-2 text-zinc-500 hover:text-zinc-900 rounded-lg hover:bg-stone-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {step === 'confirmed' && confirmedOrder ? (
            <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-5">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-mono text-zinc-500 uppercase">
                    Order #{confirmedOrder.id.slice(0, 14)}
                  </p>
                  <h3 className="font-display text-xl font-semibold text-zinc-900 mt-1">
                    Confirmed — Preparing Shipment
                  </h3>
                </div>
              </div>

              <div className="text-xs text-zinc-600 space-y-1 pt-3 border-t border-stone-100">
                <p className="font-medium text-zinc-900">{confirmedOrder.customerName}</p>
                <p>{confirmedOrder.address}</p>
                <p>
                  {confirmedOrder.city} — {confirmedOrder.postalCode}
                </p>
                <p>Phone: {confirmedOrder.phone}</p>
                <p className="pt-1">
                  Payment:{' '}
                  {confirmedOrder.paymentMethod === 'cod'
                    ? 'Cash on Delivery'
                    : 'UPI on Delivery'}
                </p>
              </div>

              <div className="pt-3 border-t border-stone-100 space-y-2">
                {confirmedOrder.items.map((item) => (
                  <div
                    key={item.productId}
                    className="flex justify-between text-xs text-zinc-700"
                  >
                    <span className="truncate pr-3">
                      {item.quantity} × {item.title}
                    </span>
                    <span className="font-mono tabular-nums shrink-0">
                      ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between text-sm font-semibold text-zinc-900 pt-2 border-t border-stone-100">
                  <span>Total Payable</span>
                  <span className="font-mono tabular-nums">
                    ₹{confirmedOrder.totalAmount.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onViewOrders();
                }}
                className="w-full py-2.5 px-4 text-sm font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162C49]"
              >
                Track in My Orders
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <p className="font-display text-lg font-semibold text-zinc-900 mb-2">
                Your bag is empty
              </p>
              <p className="text-sm text-zinc-600 max-w-xs mb-6">
                Explore handcrafted pottery, handloom textiles, cane baskets, and carved woodwork directly from village studios.
              </p>
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162C49]"
              >
                Browse Catalog
              </button>
            </div>
          ) : step === 'cart' ? (
            <div className="space-y-4">
              {subtotal < freeShippingThreshold && (
                <div className="bg-white border border-stone-200 rounded-lg px-4 py-3 text-xs text-zinc-600">
                  Add{' '}
                  <span className="font-mono tabular-nums font-medium text-zinc-900">
                    ₹{(freeShippingThreshold - subtotal).toLocaleString('en-IN')}
                  </span>{' '}
                  more for complimentary workshop-to-door shipping.
                </div>
              )}

              {items.map(({ product, quantity }) => (
                <div
                  key={product.id}
                  className="bg-white border border-stone-200 rounded-xl p-4 flex gap-4"
                >
                  <div className="w-20 h-20 rounded-lg overflow-hidden bg-[#F3F2EE] shrink-0">
                    <ProductImage
                      imageUrl={product.imageUrl}
                      title={product.title}
                      category={product.category}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <p className="text-[11px] text-zinc-500">
                        {product.category} · {product.originVillage}
                      </p>
                      <h3 className="text-sm font-semibold text-zinc-900 truncate">
                        {product.title}
                      </h3>
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-2">
                      <div className="inline-flex items-center border border-stone-200 rounded-md">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(product.id, quantity - 1)}
                          aria-label="Decrease quantity"
                          className="p-1.5 text-zinc-600 hover:text-zinc-900"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2 font-mono tabular-nums text-xs font-medium">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          disabled={quantity >= product.stock}
                          onClick={() => onUpdateQty(product.id, quantity + 1)}
                          aria-label="Increase quantity"
                          className="p-1.5 text-zinc-600 hover:text-zinc-900 disabled:opacity-40"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center gap-3">
                        {(() => {
                          const pricing = getProductPricing(product);
                          return (
                            <div className="text-right">
                              <span className="font-mono tabular-nums text-sm font-semibold text-zinc-900 block">
                                ₹{(pricing.effectivePrice * quantity).toLocaleString('en-IN')}
                              </span>
                              {pricing.hasDiscount && (
                                <span className="font-mono tabular-nums text-[11px] text-zinc-400 line-through block">
                                  ₹{(pricing.originalPrice * quantity).toLocaleString('en-IN')}
                                </span>
                              )}
                            </div>
                          );
                        })()}
                        <button
                          type="button"
                          onClick={() => onRemoveItem(product.id)}
                          aria-label={`Remove ${product.title}`}
                          className="p-1 text-zinc-400 hover:text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <form id="checkout-form" onSubmit={handlePlaceOrder} className="space-y-4">
              {!currentUser && (
                <div className="bg-white border border-stone-200 rounded-xl p-4">
                  <p className="text-xs font-medium text-zinc-900 mb-1">
                    Account Sign-In Required for Order Tracking
                  </p>
                  <p className="text-xs text-zinc-600 mb-3">
                    Sign in once with Google to link this order to your buyer account.
                  </p>
                  <button
                    type="button"
                    onClick={() => onSignIn()}
                    className="w-full py-2 px-4 text-xs font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162C49]"
                  >
                    Sign in with Google
                  </button>
                </div>
              )}

              <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Ananya Krishnan"
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Mobile Phone
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. +91 98765 43210"
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Delivery Street Address
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="House / Flat No., Street, Landmark"
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">
                      City
                    </label>
                    <input
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Tiruchirappalli"
                      className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">
                      Postal Code
                    </label>
                    <input
                      type="text"
                      required
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      placeholder="620002"
                      className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-2">
                    Payment Method
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('cod')}
                      className={`py-2 px-3 text-xs font-medium rounded-lg border text-center ${
                        paymentMethod === 'cod'
                          ? 'border-[#1E3A5F] bg-[#1E3A5F]/5 text-[#1E3A5F]'
                          : 'border-stone-200 text-zinc-700 hover:bg-stone-50'
                      }`}
                    >
                      Cash on Delivery
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('upi')}
                      className={`py-2 px-3 text-xs font-medium rounded-lg border text-center ${
                        paymentMethod === 'upi'
                          ? 'border-[#1E3A5F] bg-[#1E3A5F]/5 text-[#1E3A5F]'
                          : 'border-stone-200 text-zinc-700 hover:bg-stone-50'
                      }`}
                    >
                      UPI on Delivery
                    </button>
                  </div>
                </div>
              </div>

              {formError && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {formError}
                </p>
              )}
            </form>
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && step !== 'confirmed' && (
          <div className="p-6 bg-white border-t border-stone-200 space-y-4">
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-zinc-600">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">
                  ₹{subtotal.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between text-zinc-600">
                <span>Workshop Shipping</span>
                <span className="font-mono tabular-nums">
                  {shippingFee === 0 ? 'Complimentary' : `₹${shippingFee}`}
                </span>
              </div>
              <div className="flex justify-between text-sm font-semibold text-zinc-900 pt-2 border-t border-stone-100">
                <span>Total</span>
                <span className="font-mono tabular-nums">
                  ₹{totalAmount.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {step === 'cart' ? (
              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="w-full py-3 px-4 text-sm font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162C49] transition-colors"
              >
                Proceed to Checkout
              </button>
            ) : (
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setStep('cart')}
                  className="px-4 py-3 text-xs font-medium text-zinc-700 border border-stone-200 rounded-lg hover:bg-stone-50"
                >
                  Back
                </button>
                <button
                  type="submit"
                  form="checkout-form"
                  disabled={submitting || !currentUser}
                  className="flex-1 py-3 px-4 text-sm font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162C49] disabled:opacity-50 transition-colors"
                >
                  {submitting
                    ? 'Placing Order...'
                    : `Place Order · ₹${totalAmount.toLocaleString('en-IN')}`}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
