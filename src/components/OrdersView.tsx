import { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { CheckCircle2, Clock, PackageCheck, Truck, XCircle } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { Order, OrderStatus, ViewMode } from '../types';

interface OrdersViewProps {
  currentUser: User | null;
  onSignIn: () => Promise<void>;
  onNavigate: (view: ViewMode) => void;
}

const STATUS_META: Record<
  OrderStatus,
  { label: string; colorClass: string; Icon: typeof Clock }
> = {
  placed: { label: 'Order Placed', colorClass: 'text-amber-700', Icon: Clock },
  confirmed: { label: 'Confirmed by Artisan', colorClass: 'text-[#1E3A5F]', Icon: PackageCheck },
  shipped: { label: 'Shipped from Village', colorClass: 'text-sky-700', Icon: Truck },
  delivered: { label: 'Delivered', colorClass: 'text-emerald-700', Icon: CheckCircle2 },
  cancelled: { label: 'Cancelled', colorClass: 'text-red-700', Icon: XCircle },
};

function getTimestampSeconds(ts: unknown): number {
  if (ts && typeof ts === 'object' && 'seconds' in ts && typeof (ts as { seconds: number }).seconds === 'number') {
    return (ts as { seconds: number }).seconds;
  }
  return 0;
}

export function OrdersView({ currentUser, onSignIn, onNavigate }: OrdersViewProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    if (!currentUser) {
      setOrders([]);
      return;
    }

    setLoading(true);
    const q = query(
      collection(db, 'orders'),
      where('customerId', '==', currentUser.uid)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as Order)
          .sort((a, b) => getTimestampSeconds(b.createdAt) - getTimestampSeconds(a.createdAt));
        setOrders(list);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'orders');
      }
    );

    return () => unsub();
  }, [currentUser]);

  const handleCancelOrder = async (order: Order) => {
    if (order.status !== 'placed') return;
    setUpdatingId(order.id);
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
    } finally {
      setUpdatingId(null);
    }
  };

  if (!currentUser) {
    return (
      <section className="max-w-[960px] mx-auto px-6 py-16">
        <div className="bg-white border border-stone-200 rounded-xl p-10 text-center">
          <h1 className="font-display text-2xl font-semibold text-zinc-900 mb-2">
            Sign in to view your orders
          </h1>
          <p className="text-sm text-zinc-600 max-w-md mx-auto mb-6">
            Track shipment updates directly from village artisans and review your order receipts.
          </p>
          <button
            type="button"
            onClick={() => onSignIn()}
            className="px-5 py-2.5 text-sm font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162C49]"
          >
            Sign in with Google
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-[1100px] mx-auto px-6 py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-stone-200 mb-8">
        <div>
          <p className="text-xs text-zinc-500 mb-1">Buyer Order History</p>
          <h1 className="font-display text-3xl font-semibold text-zinc-900">
            My Orders
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('storefront')}
          className="text-xs font-medium text-[#1E3A5F] hover:underline self-start sm:self-auto"
        >
          Continue Shopping
        </button>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="bg-white border border-stone-200 rounded-xl p-6 animate-pulse h-36"
            />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-xl p-12 text-center">
          <h2 className="font-display text-xl font-semibold text-zinc-900 mb-2">
            No orders placed yet
          </h2>
          <p className="text-sm text-zinc-600 mb-6">
            Once you add handicrafts to your bag and check out, your orders will appear here.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('storefront')}
            className="px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162C49]"
          >
            Explore Handicrafts
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {orders.map((order) => {
            const meta = STATUS_META[order.status] || STATUS_META.placed;
            const StatusIcon = meta.Icon;

            return (
              <article
                key={order.id}
                className="bg-white border border-stone-200 rounded-xl p-6"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-stone-100">
                  <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-500">
                    <span className="font-mono font-medium text-zinc-900">
                      #{order.id.slice(0, 14)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {order.paymentMethod === 'cod'
                        ? 'Cash on Delivery'
                        : 'UPI on Delivery'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {order.city}, {order.postalCode}
                    </span>
                  </div>

                  <div className={`inline-flex items-center gap-1.5 text-xs font-medium ${meta.colorClass}`}>
                    <StatusIcon className="w-4 h-4" />
                    <span>{meta.label}</span>
                  </div>
                </div>

                <div className="py-4 space-y-2.5">
                  {order.items.map((item, idx) => (
                    <div
                      key={`${order.id}-${item.productId}-${idx}`}
                      className="flex items-center justify-between gap-4 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-zinc-900 truncate">
                          {item.quantity} × {item.title}
                        </p>
                        <p className="text-xs text-zinc-500">
                          Crafted by {item.artisanName}
                        </p>
                      </div>
                      <p className="font-mono tabular-nums text-sm text-zinc-900 shrink-0">
                        ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="pt-4 border-t border-stone-100 flex flex-wrap items-center justify-between gap-4">
                  <p className="text-xs text-zinc-500">
                    Delivering to: {order.customerName} ({order.phone})
                  </p>
                  <div className="flex items-center gap-4">
                    {order.status === 'placed' && (
                      <button
                        type="button"
                        disabled={updatingId === order.id}
                        onClick={() => handleCancelOrder(order)}
                        className="text-xs font-medium text-red-700 hover:underline disabled:opacity-50"
                      >
                        {updatingId === order.id ? 'Cancelling...' : 'Cancel Order'}
                      </button>
                    )}
                    <p className="font-mono tabular-nums text-base font-semibold text-zinc-900">
                      Total: ₹{order.totalAmount.toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
