import { useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { AdminPanelView } from './components/AdminPanelView';
import { ArtisanPortalView } from './components/ArtisanPortalView';
import { ArtisansDirectoryView } from './components/ArtisansDirectoryView';
import { CartDrawer } from './components/CartDrawer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { OrdersView } from './components/OrdersView';
import { ProductDetailModal } from './components/ProductDetailModal';
import { StorefrontView } from './components/StorefrontView';
import {
  migrateLegacyStarterPrices,
  seedInitialMarketplaceData,
  STARTER_ARTISANS,
  STARTER_PRODUCTS,
} from './data/seedCatalog';
import {
  ADMIN_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './lib/firebase';
import {
  ArtisanStudio,
  CartItem,
  HandicraftProduct,
  UserProfile,
  ViewMode,
} from './types';

const CART_STORAGE_KEY = 'karigar_collective_cart_v1';

function AppContent() {
  const [currentView, setCurrentView] = useState<ViewMode>('storefront');
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdminUser, setIsAdminUser] = useState(false);

  const [liveProducts, setLiveProducts] = useState<HandicraftProduct[]>([]);
  const [liveArtisans, setLiveArtisans] = useState<ArtisanStudio[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);

  const [selectedProduct, setSelectedProduct] = useState<HandicraftProduct | null>(null);
  const [selectedArtisanFilter, setSelectedArtisanFilter] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const seededOnceRef = useRef(false);
  const migratedPricesRef = useRef(false);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  // Auth listener & User Profile sync
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      setAuthReady(true);

      if (!user) {
        setUserProfile(null);
        setIsAdminUser(false);
        return;
      }

      const emailMatch =
        user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase() && user.emailVerified;

      try {
        const adminSnap = await getDoc(doc(db, 'admins', user.uid));
        setIsAdminUser(Boolean(emailMatch || adminSnap.exists()));
      } catch {
        setIsAdminUser(Boolean(emailMatch));
      }

      try {
        const userRef = doc(db, 'users', user.uid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          setUserProfile(userSnap.data() as UserProfile);
        } else {
          const newProfile: UserProfile = {
            uid: user.uid,
            displayName: (user.displayName || 'Craft Patron').slice(0, 100),
            email: (user.email || 'user@example.com').slice(0, 160),
            role: emailMatch ? 'admin' : 'customer',
          };
          await setDoc(userRef, {
            ...newProfile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setUserProfile(newProfile);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
      }
    });

    return () => unsub();
  }, []);

  // Live Firestore Products & Artisans listeners (publicly readable)
  useEffect(() => {
    const unsubProducts = onSnapshot(
      query(collection(db, 'products'), orderBy('createdAt', 'desc')),
      (snap) => {
        setLiveProducts(snap.docs.map((d) => d.data() as HandicraftProduct));
        setCatalogLoading(false);
      },
      (err) => {
        setCatalogLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'products');
      }
    );

    const unsubArtisans = onSnapshot(
      query(collection(db, 'artisans'), orderBy('createdAt', 'desc')),
      (snap) => {
        setLiveArtisans(snap.docs.map((d) => d.data() as ArtisanStudio));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'artisans');
      }
    );

    return () => {
      unsubProducts();
      unsubArtisans();
    };
  }, []);

  // Auto-seed starter catalog into Firestore once when Admin signs in and DB is empty,
  // or apply reduced pricing migration if legacy un-discounted starter products exist.
  useEffect(() => {
    if (!authReady || !isAdminUser || catalogLoading) return;

    if (liveProducts.length === 0 && !seededOnceRef.current) {
      seededOnceRef.current = true;
      seedInitialMarketplaceData().catch(() => {
        seededOnceRef.current = false;
      });
    } else if (liveProducts.length > 0 && !migratedPricesRef.current) {
      migratedPricesRef.current = true;
      migrateLegacyStarterPrices(liveProducts).catch(() => {
        migratedPricesRef.current = false;
      });
    }
  }, [authReady, isAdminUser, catalogLoading, liveProducts]);

  const displayedProducts = useMemo(() => {
    if (liveProducts.length === 0) {
      return STARTER_PRODUCTS;
    }
    const liveIds = new Set(liveProducts.map((p) => p.id));
    const missingStarters = STARTER_PRODUCTS.filter((sp) => !liveIds.has(sp.id));
    return [...liveProducts, ...missingStarters];
  }, [liveProducts]);

  const liveProductById = useMemo(
    () => new Map(displayedProducts.map((p) => [p.id, p])),
    [displayedProducts]
  );

  const resolvedCart = useMemo(
    () =>
      cart
        .map((item) => {
          const fresh = liveProductById.get(item.product.id);
          if (!fresh) return null;
          const effectivePrice =
            typeof fresh.discountPrice === 'number' &&
            fresh.discountPrice > 0 &&
            fresh.discountPrice < (fresh.originalPrice ?? fresh.price)
              ? fresh.discountPrice
              : (fresh.originalPrice ?? fresh.price);
          return effectivePrice < 500 ? { product: fresh, quantity: item.quantity } : null;
        })
        .filter((item): item is CartItem => item !== null),
    [cart, liveProductById]
  );

  const resolvedSelectedProduct = useMemo(() => {
    if (!selectedProduct) return null;
    return liveProductById.get(selectedProduct.id) || selectedProduct;
  }, [selectedProduct, liveProductById]);

  const displayedArtisans = useMemo(() => {
    if (liveArtisans.length === 0) {
      return STARTER_ARTISANS;
    }
    const liveIds = new Set(liveArtisans.map((a) => a.id));
    const missingStarters = STARTER_ARTISANS.filter((sa) => !liveIds.has(sa.id));
    return [...liveArtisans, ...missingStarters];
  }, [liveArtisans]);

  const liveProductIds = useMemo(
    () => new Set(liveProducts.map((p) => p.id)),
    [liveProducts]
  );

  const myArtisanProfile = useMemo(() => {
    if (!currentUser) return null;
    return liveArtisans.find((a) => a.ownerUid === currentUser.uid) || null;
  }, [currentUser, liveArtisans]);

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error('Sign in failed:', error);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleAddToCart = (product: HandicraftProduct, quantity = 1) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        const nextQty = Math.min(product.stock, existing.quantity + quantity);
        return prev.map((item) =>
          item.product.id === product.id ? { ...item, quantity: nextQty } : item
        );
      }
      return [...prev, { product, quantity: Math.min(product.stock, quantity) }];
    });
  };

  const handleUpdateCartQty = (productId: string, qty: number) => {
    if (qty <= 0) {
      setCart((prev) => prev.filter((item) => item.product.id !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.product.id === productId
          ? { ...item, quantity: Math.min(item.product.stock, qty) }
          : item
      )
    );
  };

  const handleRemoveCartItem = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const handleFilterByArtisan = (artisanId: string) => {
    setSelectedArtisanFilter(artisanId);
    setCurrentView('storefront');
    window.setTimeout(() => {
      document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  const cartCount = resolvedCart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#18181B]">
      <Navbar
        currentView={currentView}
        onNavigate={setCurrentView}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
      />

      <main className="flex-1">
        {currentView === 'storefront' && (
          <StorefrontView
            products={displayedProducts}
            loading={catalogLoading}
            selectedArtisanFilter={selectedArtisanFilter}
            onClearArtisanFilter={() => setSelectedArtisanFilter(null)}
            onSelectProduct={setSelectedProduct}
            onAddToCart={handleAddToCart}
            onNavigate={setCurrentView}
            currentUser={currentUser}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
          />
        )}

        {currentView === 'artisans' && (
          <ArtisansDirectoryView
            artisans={displayedArtisans}
            products={displayedProducts}
            onFilterByArtisan={handleFilterByArtisan}
            onNavigate={setCurrentView}
          />
        )}

        {currentView === 'artisan-portal' && (
          <ArtisanPortalView
            currentUser={currentUser}
            onSignIn={handleSignIn}
            artisanProfile={myArtisanProfile}
            allProducts={displayedProducts}
          />
        )}

        {currentView === 'orders' && (
          <OrdersView
            currentUser={currentUser}
            onSignIn={handleSignIn}
            onNavigate={setCurrentView}
          />
        )}

        {currentView === 'admin' && (
          <AdminPanelView
            currentUser={currentUser}
            isAdmin={isAdminUser}
            onSignIn={handleSignIn}
            artisans={displayedArtisans}
            products={displayedProducts}
            liveProductCount={liveProducts.length}
          />
        )}
      </main>

      <footer className="border-t border-stone-200/80 bg-white mt-12">
        <div className="max-w-[1280px] mx-auto px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-zinc-500">
          <p className="font-medium text-zinc-800">
            Karigar Collective — Rural Handicraft Sales Portal
          </p>
          <div className="flex flex-wrap items-center gap-6">
            <button
              type="button"
              onClick={() => setCurrentView('storefront')}
              className="hover:text-zinc-900"
            >
              Catalog
            </button>
            <button
              type="button"
              onClick={() => setCurrentView('artisans')}
              className="hover:text-zinc-900"
            >
              Workshops
            </button>
            <button
              type="button"
              onClick={() => setCurrentView('artisan-portal')}
              className="hover:text-zinc-900"
            >
              Artisan Studio
            </button>
            <button
              type="button"
              onClick={() => setCurrentView('orders')}
              className="hover:text-zinc-900"
            >
              Orders
            </button>
          </div>
        </div>
      </footer>

      <ProductDetailModal
        product={resolvedSelectedProduct}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={handleAddToCart}
        onFilterByArtisan={handleFilterByArtisan}
      />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={resolvedCart}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={() => setCart([])}
        currentUser={currentUser}
        userProfile={userProfile}
        onSignIn={handleSignIn}
        liveProductIds={liveProductIds}
        onViewOrders={() => setCurrentView('orders')}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
