import { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { Edit3, Plus, Tag, Trash2, X } from 'lucide-react';
import { CRAFT_IMAGE_PRESETS, seedInitialMarketplaceData } from '../data/seedCatalog';
import { ADMIN_EMAIL, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  ArtisanStudio,
  CRAFT_CATEGORIES,
  CraftCategory,
  getProductPricing,
  HandicraftProduct,
  MAX_SELLING_PRICE,
  Order,
  OrderStatus,
  UserProfile,
} from '../types';
import { ProductImage } from './ProductImage';

interface AdminPanelViewProps {
  currentUser: User | null;
  isAdmin: boolean;
  onSignIn: () => Promise<void>;
  artisans: ArtisanStudio[];
  products: HandicraftProduct[];
  liveProductCount: number;
}

export function AdminPanelView({
  currentUser,
  isAdmin,
  onSignIn,
  artisans,
  products,
  liveProductCount,
}: AdminPanelViewProps) {
  const [tab, setTab] = useState<'products' | 'orders' | 'artisans' | 'users'>('products');
  const [orders, setOrders] = useState<Order[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [seeding, setSeeding] = useState(false);

  // Add / Edit Product Modal State
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<HandicraftProduct | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CraftCategory>('Pottery');
  const [originalPriceInput, setOriginalPriceInput] = useState('1500');
  const [discountPriceInput, setDiscountPriceInput] = useState('');
  const [stockInput, setStockInput] = useState('10');
  const [materials, setMaterials] = useState('');
  const [dimensions, setDimensions] = useState('');
  const [description, setDescription] = useState('');
  const [imagePreset, setImagePreset] = useState<string>(CRAFT_IMAGE_PRESETS[0].url);
  const [customImageUrl, setCustomImageUrl] = useState('');
  const [selectedArtisanId, setSelectedArtisanId] = useState('');
  const [productStatus, setProductStatus] = useState<'available' | 'archived'>('available');
  const [savingProduct, setSavingProduct] = useState(false);
  const [productFormError, setProductFormError] = useState('');

  // Quick Update Price Modal State
  const [priceModalProduct, setPriceModalProduct] = useState<HandicraftProduct | null>(null);
  const [quickOriginalPrice, setQuickOriginalPrice] = useState('');
  const [quickDiscountPrice, setQuickDiscountPrice] = useState('');
  const [savingPrice, setSavingPrice] = useState(false);
  const [priceError, setPriceError] = useState('');

  // Inline Delete Confirmation State
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!currentUser || !isAdmin) {
      setOrders([]);
      setUsers([]);
      return;
    }

    const unsubOrders = onSnapshot(
      query(collection(db, 'orders'), orderBy('createdAt', 'desc')),
      (snap) => {
        setOrders(snap.docs.map((d) => d.data() as Order));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
    );

    const unsubUsers = onSnapshot(
      query(collection(db, 'users'), orderBy('createdAt', 'desc')),
      (snap) => {
        setUsers(snap.docs.map((d) => d.data() as UserProfile));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'users')
    );

    return () => {
      unsubOrders();
      unsubUsers();
    };
  }, [currentUser, isAdmin]);

  if (!currentUser) {
    return (
      <section className="max-w-[960px] mx-auto px-6 py-16">
        <div className="bg-white border border-stone-200 rounded-xl p-10 text-center">
          <p className="text-xs font-medium text-zinc-500 mb-2">Administration Console</p>
          <h1 className="font-display text-3xl font-semibold text-zinc-900 mb-3">
            Sign in with administrator credentials
          </h1>
          <p className="text-sm text-zinc-600 max-w-md mx-auto mb-6">
            Access product management, pricing updates, user accounts, artisan studio approvals, and platform sales orders.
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

  if (!isAdmin) {
    return (
      <section className="max-w-[760px] mx-auto px-6 py-16">
        <div className="bg-white border border-stone-200 rounded-xl p-8">
          <p className="text-xs font-medium text-amber-700 mb-2">Restricted Area</p>
          <h1 className="font-display text-2xl font-semibold text-zinc-900 mb-2">
            Administrator access required
          </h1>
          <p className="text-sm text-zinc-600 leading-relaxed">
            You are currently signed in as{' '}
            <span className="font-medium text-zinc-900">{currentUser.email}</span>. Platform administration is restricted to the designated administrator account (
            <span className="font-mono text-xs">{ADMIN_EMAIL}</span>).
          </p>
        </div>
      </section>
    );
  }

  const totalRevenue = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.totalAmount, 0);

  const liveProducts = products.filter((p) => !p.isStarterSeed);

  const handleSeedCatalog = async () => {
    setSeeding(true);
    try {
      await seedInitialMarketplaceData();
    } finally {
      setSeeding(false);
    }
  };

  const openAddProductModal = () => {
    setEditingProduct(null);
    setTitle('');
    setCategory('Pottery');
    setOriginalPriceInput('399');
    setDiscountPriceInput('299');
    setStockInput('10');
    setMaterials('Natural river clay, organic mineral finish');
    setDimensions('');
    setDescription('');
    setImagePreset(CRAFT_IMAGE_PRESETS[0].url);
    setCustomImageUrl('');
    setSelectedArtisanId(artisans[0]?.id || currentUser.uid);
    setProductStatus('available');
    setProductFormError('');
    setProductModalOpen(true);
  };

  const openEditProductModal = (product: HandicraftProduct) => {
    const pricing = getProductPricing(product);
    setEditingProduct(product);
    setTitle(product.title);
    setCategory(product.category);
    setOriginalPriceInput(String(pricing.originalPrice));
    setDiscountPriceInput(pricing.hasDiscount && pricing.discountPrice ? String(pricing.discountPrice) : '');
    setStockInput(String(product.stock));
    setMaterials(product.materials);
    setDimensions(product.dimensions || '');
    setDescription(product.description);
    const isPreset = CRAFT_IMAGE_PRESETS.some((p) => p.url === product.imageUrl);
    if (isPreset) {
      setImagePreset(product.imageUrl);
      setCustomImageUrl('');
    } else {
      setImagePreset('custom');
      setCustomImageUrl(product.imageUrl);
    }
    setSelectedArtisanId(product.artisanId);
    setProductStatus(product.status);
    setProductFormError('');
    setProductModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setProductFormError('');

    const cleanTitle = title.trim().slice(0, 120);
    const cleanDesc = description.trim().slice(0, 1000);
    const cleanMaterials = materials.trim().slice(0, 120) || 'Handcrafted natural materials';
    const cleanDimensions = dimensions.trim().slice(0, 80);
    const resolvedImage =
      imagePreset === 'custom'
        ? customImageUrl.trim().slice(0, 1000)
        : imagePreset;

    const origPrice = Number(originalPriceInput);
    const hasDiscInput = discountPriceInput.trim() !== '';
    const discPrice = hasDiscInput ? Number(discountPriceInput) : null;
    const stockQty = Math.floor(Number(stockInput));

    if (cleanTitle.length < 2) {
      setProductFormError('Product name must be at least 2 characters.');
      return;
    }
    if (cleanDesc.length < 10) {
      setProductFormError('Description must be at least 10 characters.');
      return;
    }
    if (!resolvedImage) {
      setProductFormError('Select a studio image or enter a valid image URL.');
      return;
    }
    if (!Number.isFinite(origPrice) || origPrice <= 0 || origPrice > 1000000) {
      setProductFormError('Enter a valid original price greater than 0.');
      return;
    }
    if (discPrice !== null) {
      if (!Number.isFinite(discPrice) || discPrice <= 0) {
        setProductFormError('Discount price must be greater than 0.');
        return;
      }
      if (discPrice >= origPrice) {
        setProductFormError('Discount price must be lower than the original price.');
        return;
      }
      if (discPrice > MAX_SELLING_PRICE) {
        setProductFormError(
          `Selling price must be below ₹500 (maximum ₹${MAX_SELLING_PRICE}).`
        );
        return;
      }
    } else if (origPrice > MAX_SELLING_PRICE) {
      setProductFormError(
        `Price of ₹500 or above is not allowed. Keep selling price below ₹500 (maximum ₹${MAX_SELLING_PRICE}) or add a discount price under ₹500.`
      );
      return;
    }
    if (!Number.isFinite(stockQty) || stockQty < 0 || stockQty > 10000) {
      setProductFormError('Stock quantity must be between 0 and 10,000.');
      return;
    }

    const effectivePrice = discPrice !== null ? discPrice : origPrice;
    const matchedArtisan = artisans.find((a) => a.id === selectedArtisanId);
    const artisanId = editingProduct?.artisanId || matchedArtisan?.id || currentUser.uid;
    const artisanName =
      matchedArtisan?.artisanName ||
      editingProduct?.artisanName ||
      currentUser.displayName ||
      'Master Artisan';
    const studioName =
      matchedArtisan?.studioName ||
      editingProduct?.studioName ||
      'Karigar Collective Studio';
    const originVillage = matchedArtisan
      ? `${matchedArtisan.village}, ${matchedArtisan.state}`
      : editingProduct?.originVillage || 'Tiruchirappalli, Tamil Nadu';

    setSavingProduct(true);
    const prodId =
      editingProduct?.id ||
      `prod_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    try {
      if (editingProduct) {
        await updateDoc(doc(db, 'products', prodId), {
          artisanName: artisanName.slice(0, 80),
          studioName: studioName.slice(0, 100),
          originVillage: originVillage.slice(0, 120),
          title: cleanTitle,
          category,
          originalPrice: origPrice,
          discountPrice: discPrice !== null ? discPrice : deleteField(),
          price: effectivePrice,
          stock: stockQty,
          materials: cleanMaterials,
          dimensions: cleanDimensions,
          description: cleanDesc,
          imageUrl: resolvedImage,
          status: productStatus,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'products', prodId), {
          id: prodId,
          artisanId,
          artisanName: artisanName.slice(0, 80),
          studioName: studioName.slice(0, 100),
          originVillage: originVillage.slice(0, 120),
          title: cleanTitle,
          category,
          originalPrice: origPrice,
          ...(discPrice !== null ? { discountPrice: discPrice } : {}),
          price: effectivePrice,
          stock: stockQty,
          materials: cleanMaterials,
          dimensions: cleanDimensions,
          description: cleanDesc,
          imageUrl: resolvedImage,
          status: productStatus,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setProductModalOpen(false);
    } catch (error) {
      handleFirestoreError(
        error,
        editingProduct ? OperationType.UPDATE : OperationType.CREATE,
        `products/${prodId}`
      );
    } finally {
      setSavingProduct(false);
    }
  };

  const openUpdatePriceModal = (product: HandicraftProduct) => {
    const pricing = getProductPricing(product);
    setPriceModalProduct(product);
    setQuickOriginalPrice(String(pricing.originalPrice));
    setQuickDiscountPrice(
      pricing.hasDiscount && pricing.discountPrice ? String(pricing.discountPrice) : ''
    );
    setPriceError('');
  };

  const handleSaveQuickPrice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!priceModalProduct) return;
    setPriceError('');

    const origPrice = Number(quickOriginalPrice);
    const hasDisc = quickDiscountPrice.trim() !== '';
    const discPrice = hasDisc ? Number(quickDiscountPrice) : null;

    if (!Number.isFinite(origPrice) || origPrice <= 0 || origPrice > 1000000) {
      setPriceError('Enter a valid original price greater than 0.');
      return;
    }
    if (discPrice !== null) {
      if (!Number.isFinite(discPrice) || discPrice <= 0) {
        setPriceError('Discount price must be greater than 0.');
        return;
      }
      if (discPrice >= origPrice) {
        setPriceError('Discount price must be lower than the original price.');
        return;
      }
      if (discPrice > MAX_SELLING_PRICE) {
        setPriceError(
          `Discount selling price must be below ₹500 (maximum ₹${MAX_SELLING_PRICE}).`
        );
        return;
      }
    } else if (origPrice > MAX_SELLING_PRICE) {
      setPriceError(
        `Price of ₹500 or above is not allowed. Set a price below ₹500 (maximum ₹${MAX_SELLING_PRICE}) or enter a discount price under ₹500.`
      );
      return;
    }

    const effectivePrice = discPrice !== null ? discPrice : origPrice;
    setSavingPrice(true);
    try {
      await updateDoc(doc(db, 'products', priceModalProduct.id), {
        originalPrice: origPrice,
        discountPrice: discPrice !== null ? discPrice : deleteField(),
        price: effectivePrice,
        updatedAt: serverTimestamp(),
      });
      setPriceModalProduct(null);
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `products/${priceModalProduct.id}`
      );
    } finally {
      setSavingPrice(false);
    }
  };

  const handleToggleArtisanStatus = async (artisan: ArtisanStudio) => {
    const nextStatus = artisan.status === 'active' ? 'suspended' : 'active';
    try {
      await updateDoc(doc(db, 'artisans', artisan.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `artisans/${artisan.id}`);
    }
  };

  const handleOrderStatus = async (order: Order, nextStatus: OrderStatus) => {
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  const handleToggleProduct = async (product: HandicraftProduct) => {
    const nextStatus = product.status === 'available' ? 'archived' : 'available';
    try {
      await updateDoc(doc(db, 'products', product.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `products/${product.id}`);
    }
  };

  const handleConfirmDeleteProduct = async (productId: string) => {
    setDeletingId(productId);
    try {
      await deleteDoc(doc(db, 'products', productId));
      setConfirmDeleteId(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `products/${productId}`);
    } finally {
      setDeletingId(null);
    }
  };

  const previewUrl =
    imagePreset === 'custom' ? customImageUrl.trim() : imagePreset;

  return (
    <section className="max-w-[1280px] mx-auto px-6 py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-stone-200">
        <div>
          <p className="text-xs text-zinc-500 mb-1">Platform Governance &amp; Catalog Control</p>
          <h1 className="font-display text-3xl font-semibold text-zinc-900">
            Admin Dashboard
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {liveProductCount === 0 && (
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedCatalog}
              className="px-4 py-2 text-xs font-medium text-zinc-800 bg-white border border-stone-200 rounded-lg hover:bg-stone-50 disabled:opacity-50 whitespace-nowrap"
            >
              {seeding ? 'Syncing Catalog...' : 'Sync Starter Catalog to Database'}
            </button>
          )}
          <button
            type="button"
            onClick={openAddProductModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162C49] whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Product</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 border border-stone-200 rounded-xl bg-white divide-y lg:divide-y-0 lg:divide-x divide-stone-200">
        <div className="p-5">
          <p className="text-xs text-zinc-500">Products in Catalog</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-zinc-900 mt-1">
            {liveProducts.length}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-zinc-500">Gross Sales</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-zinc-900 mt-1">
            ₹{totalRevenue.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-zinc-500">Orders</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-zinc-900 mt-1">
            {orders.length}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-zinc-500">Registered Users</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-zinc-900 mt-1">
            {users.length}
          </p>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EFECE5] rounded-lg w-fit">
          {(
            [
              { id: 'products', label: 'Products & Pricing' },
              { id: 'orders', label: 'Sales & Orders' },
              { id: 'artisans', label: 'Artisans' },
              { id: 'users', label: 'Users' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === t.id
                  ? 'bg-white text-zinc-900 shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 bg-white border border-stone-200 rounded-xl overflow-hidden">
        {tab === 'products' && (
          <div className="overflow-x-auto">
            {liveProducts.length === 0 ? (
              <div className="p-12 text-center">
                <h2 className="font-display text-xl font-semibold text-zinc-900 mb-2">
                  No products saved in database yet
                </h2>
                <p className="text-sm text-zinc-600 mb-6 max-w-md mx-auto">
                  Add your first handicraft product or sync the starter rural craft catalog to Firestore so you can edit prices, stock, and discounts permanently.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={openAddProductModal}
                    className="px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162C49]"
                  >
                    Add New Product
                  </button>
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={handleSeedCatalog}
                    className="px-4 py-2 text-xs font-medium text-zinc-800 border border-stone-200 rounded-lg hover:bg-stone-50"
                  >
                    {seeding ? 'Syncing...' : 'Sync Starter Catalog'}
                  </button>
                </div>
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-stone-200 text-xs text-zinc-500">
                    <th className="py-3 px-4 font-medium">Product</th>
                    <th className="py-3 px-4 font-medium">Category</th>
                    <th className="py-3 px-4 font-medium text-right">Original Price</th>
                    <th className="py-3 px-4 font-medium text-right">Selling Price</th>
                    <th className="py-3 px-4 font-medium text-right">Stock</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Manage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 text-sm">
                  {liveProducts.map((p) => {
                    const pricing = getProductPricing(p);
                    const isConfirming = confirmDeleteId === p.id;

                    return (
                      <tr key={p.id} className="hover:bg-stone-50/60">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3 min-w-[220px]">
                            <div className="w-12 h-10 rounded-md overflow-hidden bg-[#F3F2EE] shrink-0">
                              <ProductImage
                                imageUrl={p.imageUrl}
                                title={p.title}
                                category={p.category}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="font-medium text-zinc-900 truncate max-w-[240px]">
                                {p.title}
                              </p>
                              <p className="text-xs text-zinc-500 truncate max-w-[240px]">
                                {p.studioName}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-zinc-600 whitespace-nowrap">
                          {p.category}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-xs">
                          {pricing.hasDiscount ? (
                            <span className="text-zinc-400 line-through">
                              ₹{pricing.originalPrice.toLocaleString('en-IN')}
                            </span>
                          ) : (
                            <span className="text-zinc-700">
                              ₹{pricing.originalPrice.toLocaleString('en-IN')}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                          <span
                            className={`font-semibold ${
                              pricing.effectivePrice > MAX_SELLING_PRICE
                                ? 'text-red-700'
                                : 'text-zinc-900'
                            }`}
                          >
                            ₹{pricing.effectivePrice.toLocaleString('en-IN')}
                          </span>
                          {pricing.hasDiscount && (
                            <span className="ml-1.5 text-[11px] font-medium text-emerald-700">
                              (-{pricing.discountPercent}%)
                            </span>
                          )}
                          {pricing.effectivePrice > MAX_SELLING_PRICE && (
                            <span className="block text-[10px] font-sans text-red-600">
                              Above ₹499 · hidden on store
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-zinc-900">
                          {p.stock}
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <button
                            type="button"
                            onClick={() => handleToggleProduct(p)}
                            className={`font-medium capitalize hover:underline ${
                              p.status === 'available'
                                ? 'text-emerald-700'
                                : 'text-zinc-500'
                            }`}
                          >
                            {p.status}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isConfirming ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                disabled={deletingId === p.id}
                                onClick={() => handleConfirmDeleteProduct(p.id)}
                                className="px-2.5 py-1 text-xs font-medium text-white bg-red-600 rounded hover:bg-red-700 disabled:opacity-50"
                              >
                                {deletingId === p.id ? 'Deleting...' : 'Confirm Delete'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 text-xs font-medium text-zinc-600 border border-stone-200 rounded hover:bg-stone-100"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openUpdatePriceModal(p)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#1E3A5F] border border-[#1E3A5F]/25 rounded-md hover:bg-[#1E3A5F]/5"
                              >
                                <Tag className="w-3.5 h-3.5" />
                                <span>Update Price</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditProductModal(p)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-zinc-700 border border-stone-200 rounded-md hover:bg-stone-100"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(p.id)}
                                aria-label={`Delete ${p.title}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 border border-red-200 rounded-md hover:bg-red-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete</span>
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {tab === 'orders' && (
          <div className="overflow-x-auto">
            {orders.length === 0 ? (
              <p className="p-10 text-center text-sm text-zinc-600">
                No customer orders recorded yet.
              </p>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-stone-200 text-xs text-zinc-500">
                    <th className="py-3 px-4 font-medium">Order</th>
                    <th className="py-3 px-4 font-medium">Customer</th>
                    <th className="py-3 px-4 font-medium">Items</th>
                    <th className="py-3 px-4 font-medium text-right">Amount</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 text-sm">
                  {orders.map((o) => (
                    <tr key={o.id} className="hover:bg-stone-50/60">
                      <td className="py-3 px-4 font-mono text-xs text-zinc-700">
                        #{o.id.slice(0, 12)}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <p className="font-medium text-zinc-900">{o.customerName}</p>
                        <p className="text-zinc-500">
                          {o.city} · {o.phone}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-zinc-700">
                        {o.items.map((i) => `${i.quantity}× ${i.title}`).join(', ')}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        ₹{o.totalAmount.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={o.status}
                          onChange={(e) =>
                            handleOrderStatus(o, e.target.value as OrderStatus)
                          }
                          aria-label="Order status"
                          className="px-2.5 py-1 text-xs border border-stone-200 rounded-md bg-white"
                        >
                          <option value="placed">Placed</option>
                          <option value="confirmed">Confirmed</option>
                          <option value="shipped">Shipped</option>
                          <option value="delivered">Delivered</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {tab === 'artisans' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-stone-200 text-xs text-zinc-500">
                  <th className="py-3 px-4 font-medium">Workshop</th>
                  <th className="py-3 px-4 font-medium">Artisan</th>
                  <th className="py-3 px-4 font-medium">Village &amp; State</th>
                  <th className="py-3 px-4 font-medium">Specialty</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-sm">
                {artisans.map((a) => (
                  <tr key={a.id} className="hover:bg-stone-50/60">
                    <td className="py-3 px-4 font-medium text-zinc-900">{a.studioName}</td>
                    <td className="py-3 px-4 text-xs text-zinc-700">{a.artisanName}</td>
                    <td className="py-3 px-4 text-xs text-zinc-600">
                      {a.village}, {a.state}
                    </td>
                    <td className="py-3 px-4 text-xs text-zinc-600">{a.craftSpecialty}</td>
                    <td className="py-3 px-4 text-xs font-medium capitalize">
                      <span
                        className={
                          a.status === 'active' ? 'text-emerald-700' : 'text-red-700'
                        }
                      >
                        {a.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleToggleArtisanStatus(a)}
                        className="text-xs font-medium text-[#1E3A5F] hover:underline"
                      >
                        {a.status === 'active' ? 'Suspend' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'users' && (
          <div className="overflow-x-auto">
            {users.length === 0 ? (
              <p className="p-10 text-center text-sm text-zinc-600">
                No registered user profiles yet.
              </p>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-stone-200 text-xs text-zinc-500">
                    <th className="py-3 px-4 font-medium">Name</th>
                    <th className="py-3 px-4 font-medium">Email</th>
                    <th className="py-3 px-4 font-medium">Role</th>
                    <th className="py-3 px-4 font-medium">City</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 text-sm">
                  {users.map((u) => (
                    <tr key={u.uid} className="hover:bg-stone-50/60">
                      <td className="py-3 px-4 font-medium text-zinc-900">
                        {u.displayName}
                      </td>
                      <td className="py-3 px-4 text-xs text-zinc-600">{u.email}</td>
                      <td className="py-3 px-4 text-xs capitalize text-zinc-700">
                        {u.role}
                      </td>
                      <td className="py-3 px-4 text-xs text-zinc-600">
                        {u.city || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      {/* Add / Edit Product Modal */}
      {productModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={editingProduct ? 'Edit Product' : 'Add New Product'}
        >
          <div className="bg-white border border-stone-200 rounded-xl max-w-2xl w-full p-6 my-auto shadow-xl">
            <div className="flex items-center justify-between pb-4 border-b border-stone-200 mb-5">
              <h2 className="font-display text-xl font-semibold text-zinc-900">
                {editingProduct ? 'Edit Product Details' : 'Add New Handicraft Product'}
              </h2>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                aria-label="Close modal"
                className="p-1.5 text-zinc-500 hover:text-zinc-900 rounded-lg hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Product Name
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Hand-Painted Terracotta Lamp"
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as CraftCategory)}
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg bg-white focus:outline-none focus:border-[#1E3A5F]"
                  >
                    {CRAFT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Original Price (₹)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={originalPriceInput}
                    onChange={(e) => setOriginalPriceInput(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg font-mono focus:outline-none focus:border-[#1E3A5F]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Discount Price (₹, max 499)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={discountPriceInput}
                    onChange={(e) => setDiscountPriceInput(e.target.value)}
                    placeholder="Below ₹500"
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg font-mono focus:outline-none focus:border-[#1E3A5F]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Stock Quantity
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={stockInput}
                    onChange={(e) => setStockInput(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg font-mono focus:outline-none focus:border-[#1E3A5F]"
                  />
                </div>
              </div>
              <p className="text-[11px] text-zinc-500 -mt-2">
                Maximum selling price allowed on the storefront is ₹499 (strictly below ₹500).
              </p>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Product Image
                  </label>
                  <select
                    value={imagePreset}
                    onChange={(e) => setImagePreset(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg bg-white focus:outline-none focus:border-[#1E3A5F]"
                  >
                    {CRAFT_IMAGE_PRESETS.map((preset) => (
                      <option key={preset.url} value={preset.url}>
                        {preset.label}
                      </option>
                    ))}
                    <option value="custom">Custom Image URL</option>
                  </select>
                  {imagePreset === 'custom' && (
                    <input
                      type="url"
                      required
                      value={customImageUrl}
                      onChange={(e) => setCustomImageUrl(e.target.value)}
                      placeholder="https://..."
                      className="mt-2 w-full px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                    />
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-24 h-20 rounded-lg overflow-hidden bg-[#F3F2EE] border border-stone-200 shrink-0">
                    <ProductImage
                      imageUrl={previewUrl}
                      title={title || 'Preview'}
                      category={category}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 space-y-2">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">
                        Originating Workshop
                      </label>
                      <select
                        value={selectedArtisanId}
                        onChange={(e) => setSelectedArtisanId(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs border border-stone-200 rounded-lg bg-white"
                      >
                        {artisans.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.studioName} ({a.village})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">
                        Catalog Visibility
                      </label>
                      <select
                        value={productStatus}
                        onChange={(e) =>
                          setProductStatus(e.target.value as 'available' | 'archived')
                        }
                        className="w-full px-3 py-1.5 text-xs border border-stone-200 rounded-lg bg-white"
                      >
                        <option value="available">Available (Visible on Storefront)</option>
                        <option value="archived">Archived (Hidden)</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Materials
                  </label>
                  <input
                    type="text"
                    required
                    value={materials}
                    onChange={(e) => setMaterials(e.target.value)}
                    placeholder="e.g. Handspun cotton, natural indigo dye"
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Dimensions (optional)
                  </label>
                  <input
                    type="text"
                    value={dimensions}
                    onChange={(e) => setDimensions(e.target.value)}
                    placeholder="e.g. 24 cm × 12 cm"
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the craftsmanship, materials, and heritage origin..."
                  className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>

              {productFormError && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {productFormError}
                </p>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-zinc-700 border border-stone-200 rounded-lg hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="px-5 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162C49] disabled:opacity-50"
                >
                  {savingProduct
                    ? 'Saving to Database...'
                    : editingProduct
                      ? 'Save Product Changes'
                      : 'Publish Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Update Price Modal */}
      {priceModalProduct && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Update Product Price"
        >
          <div className="bg-white border border-stone-200 rounded-xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200 mb-4">
              <div>
                <p className="text-xs text-zinc-500">Update Pricing</p>
                <h2 className="font-display text-lg font-semibold text-zinc-900 truncate max-w-[300px]">
                  {priceModalProduct.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPriceModalProduct(null)}
                aria-label="Close price modal"
                className="p-1.5 text-zinc-500 hover:text-zinc-900 rounded-lg hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveQuickPrice} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Original Price (₹)
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={quickOriginalPrice}
                  onChange={(e) => setQuickOriginalPrice(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg font-mono focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Discount Price (₹, max 499)
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={quickDiscountPrice}
                  onChange={(e) => setQuickDiscountPrice(e.target.value)}
                  placeholder="Leave blank to remove discount"
                  className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg font-mono focus:outline-none focus:border-[#1E3A5F]"
                />
                <p className="text-[11px] text-zinc-500 mt-1">
                  Selling price must be below ₹500 (maximum ₹499). When discounted, customers see the original price crossed out.
                </p>
              </div>

              {priceError && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {priceError}
                </p>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPriceModalProduct(null)}
                  className="px-4 py-2 text-xs font-medium text-zinc-700 border border-stone-200 rounded-lg hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPrice}
                  className="px-5 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162C49] disabled:opacity-50"
                >
                  {savingPrice ? 'Updating...' : 'Save New Price'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
