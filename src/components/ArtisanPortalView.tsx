import { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { Edit3, Minus, Plus, Trash2, X } from 'lucide-react';
import { CRAFT_IMAGE_PRESETS } from '../data/seedCatalog';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  ArtisanStudio,
  CRAFT_CATEGORIES,
  CraftCategory,
  getProductPricing,
  HandicraftProduct,
  MAX_SELLING_PRICE,
  Order,
  OrderStatus,
} from '../types';

interface ArtisanPortalViewProps {
  currentUser: User | null;
  onSignIn: () => Promise<void>;
  artisanProfile: ArtisanStudio | null;
  allProducts: HandicraftProduct[];
}

export function ArtisanPortalView({
  currentUser,
  onSignIn,
  artisanProfile,
  allProducts,
}: ArtisanPortalViewProps) {
  const [activeTab, setActiveTab] = useState<'inventory' | 'orders' | 'studio'>('inventory');
  const [artisanOrders, setArtisanOrders] = useState<Order[]>([]);

  // Artisan Registration State
  const [studioName, setStudioName] = useState('');
  const [artisanName, setArtisanName] = useState(currentUser?.displayName || '');
  const [village, setVillage] = useState('');
  const [district, setDistrict] = useState('');
  const [stateName, setStateName] = useState('');
  const [craftSpecialty, setCraftSpecialty] = useState<CraftCategory>('Pottery');
  const [bio, setBio] = useState('');
  const [savingStudio, setSavingStudio] = useState(false);
  const [studioError, setStudioError] = useState('');

  // Product Form Modal State
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<HandicraftProduct | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CraftCategory>('Pottery');
  const [price, setPrice] = useState('1200');
  const [discountPrice, setDiscountPrice] = useState('');
  const [stock, setStock] = useState('10');
  const [materials, setMaterials] = useState('');
  const [dimensions, setDimensions] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState<string>(CRAFT_IMAGE_PRESETS[0].url);
  const [savingProduct, setSavingProduct] = useState(false);
  const [productError, setProductError] = useState('');

  useEffect(() => {
    if (currentUser && !artisanName) {
      setArtisanName(currentUser.displayName || '');
    }
  }, [currentUser, artisanName]);

  useEffect(() => {
    if (artisanProfile) {
      setStudioName(artisanProfile.studioName);
      setArtisanName(artisanProfile.artisanName);
      setVillage(artisanProfile.village);
      setDistrict(artisanProfile.district);
      setStateName(artisanProfile.state);
      setCraftSpecialty(artisanProfile.craftSpecialty);
      setBio(artisanProfile.bio);
    }
  }, [artisanProfile]);

  useEffect(() => {
    if (!currentUser || !artisanProfile) {
      setArtisanOrders([]);
      return;
    }

    const q = query(
      collection(db, 'orders'),
      where('artisanIds', 'array-contains', currentUser.uid)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as Order)
          .sort((a, b) => {
            const sa =
              a.createdAt && typeof a.createdAt === 'object' && 'seconds' in a.createdAt
                ? Number((a.createdAt as { seconds: number }).seconds)
                : 0;
            const sb =
              b.createdAt && typeof b.createdAt === 'object' && 'seconds' in b.createdAt
                ? Number((b.createdAt as { seconds: number }).seconds)
                : 0;
            return sb - sa;
          });
        setArtisanOrders(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'orders');
      }
    );

    return () => unsub();
  }, [currentUser, artisanProfile]);

  const myProducts = currentUser
    ? allProducts.filter((p) => p.artisanId === currentUser.uid && !p.isStarterSeed)
    : [];

  const totalUnitsInStock = myProducts.reduce((sum, p) => sum + p.stock, 0);

  const handleSaveStudio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setStudioError('');

    const cleanStudio = studioName.trim().slice(0, 100);
    const cleanName = artisanName.trim().slice(0, 80);
    const cleanVillage = village.trim().slice(0, 80);
    const cleanDistrict = district.trim().slice(0, 80);
    const cleanState = stateName.trim().slice(0, 80);
    const cleanBio = bio.trim().slice(0, 600);

    if (
      cleanStudio.length < 2 ||
      cleanName.length < 2 ||
      cleanVillage.length < 2 ||
      cleanDistrict.length < 2 ||
      cleanState.length < 2
    ) {
      setStudioError('All workshop location and name fields require at least 2 characters.');
      return;
    }
    if (cleanBio.length < 10) {
      setStudioError('Please describe your craft tradition in at least 10 characters.');
      return;
    }

    setSavingStudio(true);
    try {
      const ref = doc(db, 'artisans', currentUser.uid);
      if (artisanProfile) {
        await updateDoc(ref, {
          studioName: cleanStudio,
          artisanName: cleanName,
          village: cleanVillage,
          district: cleanDistrict,
          state: cleanState,
          craftSpecialty,
          bio: cleanBio,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          id: currentUser.uid,
          ownerUid: currentUser.uid,
          studioName: cleanStudio,
          artisanName: cleanName,
          village: cleanVillage,
          district: cleanDistrict,
          state: cleanState,
          craftSpecialty,
          bio: cleanBio,
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(
        error,
        artisanProfile ? OperationType.UPDATE : OperationType.CREATE,
        `artisans/${currentUser.uid}`
      );
    } finally {
      setSavingStudio(false);
    }
  };

  const openNewProductModal = () => {
    setEditingProduct(null);
    setTitle('');
    setCategory(artisanProfile?.craftSpecialty || 'Pottery');
    setPrice('399');
    setDiscountPrice('299');
    setStock('10');
    setMaterials('');
    setDimensions('');
    setDescription('');
    setImageUrl(CRAFT_IMAGE_PRESETS[0].url);
    setProductError('');
    setProductModalOpen(true);
  };

  const openEditProductModal = (prod: HandicraftProduct) => {
    const pricing = getProductPricing(prod);
    setEditingProduct(prod);
    setTitle(prod.title);
    setCategory(prod.category);
    setPrice(String(pricing.originalPrice));
    setDiscountPrice(
      pricing.hasDiscount && pricing.discountPrice ? String(pricing.discountPrice) : ''
    );
    setStock(String(prod.stock));
    setMaterials(prod.materials);
    setDimensions(prod.dimensions || '');
    setDescription(prod.description);
    setImageUrl(prod.imageUrl);
    setProductError('');
    setProductModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !artisanProfile) return;
    setProductError('');

    const cleanTitle = title.trim().slice(0, 120);
    const cleanMaterials = materials.trim().slice(0, 120);
    const cleanDimensions = dimensions.trim().slice(0, 80);
    const cleanDescription = description.trim().slice(0, 1000);
    const cleanImage = imageUrl.trim().slice(0, 1000) || CRAFT_IMAGE_PRESETS[0].url;
    const origPrice = Number(price);
    const hasDisc = discountPrice.trim() !== '';
    const discPrice = hasDisc ? Number(discountPrice) : null;
    const integerStock = Math.max(0, Math.floor(Number(stock)));

    if (cleanTitle.length < 2) {
      setProductError('Product title must be at least 2 characters.');
      return;
    }
    if (!Number.isFinite(origPrice) || origPrice <= 0) {
      setProductError('Enter a valid original price greater than 0.');
      return;
    }
    if (discPrice !== null) {
      if (!Number.isFinite(discPrice) || discPrice <= 0 || discPrice >= origPrice) {
        setProductError('Discount price must be greater than 0 and less than original price.');
        return;
      }
      if (discPrice > MAX_SELLING_PRICE) {
        setProductError(`Discount selling price must be below ₹500 (maximum ₹${MAX_SELLING_PRICE}).`);
        return;
      }
    } else if (origPrice > MAX_SELLING_PRICE) {
      setProductError(`Selling price must be below ₹500 (maximum ₹${MAX_SELLING_PRICE}).`);
      return;
    }
    if (!Number.isFinite(integerStock) || integerStock < 0) {
      setProductError('Stock must be 0 or higher.');
      return;
    }
    if (cleanMaterials.length < 2) {
      setProductError('Specify the materials used.');
      return;
    }
    if (cleanDescription.length < 10) {
      setProductError('Description must be at least 10 characters.');
      return;
    }

    const effectivePrice = discPrice !== null ? discPrice : origPrice;
    setSavingProduct(true);
    const prodId =
      editingProduct?.id ||
      `prod_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    try {
      if (editingProduct) {
        await updateDoc(doc(db, 'products', prodId), {
          artisanName: artisanProfile.artisanName,
          studioName: artisanProfile.studioName,
          originVillage: `${artisanProfile.village}, ${artisanProfile.state}`,
          title: cleanTitle,
          category,
          originalPrice: origPrice,
          discountPrice: discPrice !== null ? discPrice : deleteField(),
          price: effectivePrice,
          stock: integerStock,
          materials: cleanMaterials,
          dimensions: cleanDimensions,
          description: cleanDescription,
          imageUrl: cleanImage,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'products', prodId), {
          id: prodId,
          artisanId: currentUser.uid,
          artisanName: artisanProfile.artisanName,
          studioName: artisanProfile.studioName,
          originVillage: `${artisanProfile.village}, ${artisanProfile.state}`,
          title: cleanTitle,
          category,
          originalPrice: origPrice,
          ...(discPrice !== null ? { discountPrice: discPrice } : {}),
          price: effectivePrice,
          stock: integerStock,
          materials: cleanMaterials,
          dimensions: cleanDimensions,
          description: cleanDescription,
          imageUrl: cleanImage,
          status: 'available',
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

  const handleAdjustStock = async (prod: HandicraftProduct, delta: number) => {
    const nextStock = Math.max(0, Math.min(10000, prod.stock + delta));
    if (nextStock === prod.stock) return;
    try {
      await updateDoc(doc(db, 'products', prod.id), {
        stock: nextStock,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `products/${prod.id}`);
    }
  };

  const handleToggleProductStatus = async (prod: HandicraftProduct) => {
    const nextStatus = prod.status === 'available' ? 'archived' : 'available';
    try {
      await updateDoc(doc(db, 'products', prod.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `products/${prod.id}`);
    }
  };

  const handleDeleteProduct = async (prod: HandicraftProduct) => {
    try {
      await deleteDoc(doc(db, 'products', prod.id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `products/${prod.id}`);
    }
  };

  const handleUpdateOrderStatus = async (order: Order, nextStatus: OrderStatus) => {
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  if (!currentUser) {
    return (
      <section className="max-w-[960px] mx-auto px-6 py-16">
        <div className="bg-white border border-stone-200 rounded-xl p-10 text-center">
          <p className="text-xs font-medium text-zinc-500 mb-2">Artisan Studio</p>
          <h1 className="font-display text-3xl font-semibold text-zinc-900 mb-3">
            Sell your crafts directly to buyers
          </h1>
          <p className="text-sm text-zinc-600 max-w-md mx-auto mb-6">
            Sign in with Google to register your rural workshop, upload handicraft listings, manage stock levels, and fulfill customer orders.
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

  if (!artisanProfile) {
    return (
      <section className="max-w-[760px] mx-auto px-6 py-10">
        <div className="bg-white border border-stone-200 rounded-xl p-8">
          <p className="text-xs font-medium text-zinc-500 mb-1">Artisan Onboarding</p>
          <h1 className="font-display text-2xl font-semibold text-zinc-900 mb-2">
            Create Your Rural Workshop Profile
          </h1>
          <p className="text-sm text-zinc-600 mb-6">
            Register your studio details so customers know the village origin and craft heritage behind every product you list.
          </p>

          <form onSubmit={handleSaveStudio} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Workshop / Studio Name
                </label>
                <input
                  type="text"
                  required
                  value={studioName}
                  onChange={(e) => setStudioName(e.target.value)}
                  placeholder="e.g. Kaveri Clay Collective"
                  className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Lead Artisan Name
                </label>
                <input
                  type="text"
                  required
                  value={artisanName}
                  onChange={(e) => setArtisanName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Village / Town
                </label>
                <input
                  type="text"
                  required
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  placeholder="Lalgudi"
                  className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  District
                </label>
                <input
                  type="text"
                  required
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="Tiruchirappalli"
                  className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  State
                </label>
                <input
                  type="text"
                  required
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  placeholder="Tamil Nadu"
                  className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Primary Craft Specialty
              </label>
              <select
                value={craftSpecialty}
                onChange={(e) => setCraftSpecialty(e.target.value as CraftCategory)}
                className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg bg-white focus:outline-none focus:border-[#1E3A5F]"
              >
                {CRAFT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Craft Story &amp; Methods
              </label>
              <textarea
                required
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Share your traditional techniques, natural materials, and workshop heritage..."
                className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>

            {studioError && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {studioError}
              </p>
            )}

            <button
              type="submit"
              disabled={savingStudio}
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162C49] disabled:opacity-50"
            >
              {savingStudio ? 'Creating Studio...' : 'Create Artisan Account'}
            </button>
          </form>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-[1280px] mx-auto px-6 py-10">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-stone-200">
        <div>
          <p className="text-xs text-zinc-500 mb-1">
            Artisan Studio · {artisanProfile.village}, {artisanProfile.state}
          </p>
          <h1 className="font-display text-3xl font-semibold text-zinc-900">
            {artisanProfile.studioName}
          </h1>
        </div>

        <button
          type="button"
          onClick={openNewProductModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162C49] whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Upload New Handicraft</span>
        </button>
      </div>

      {artisanProfile.status === 'suspended' && (
        <div className="mt-6 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-900">
          Your workshop status is currently suspended by an administrator. New product uploads are paused until reinstated.
        </div>
      )}

      {/* KPI Strip */}
      <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 border border-stone-200 rounded-xl bg-white divide-y sm:divide-y-0 sm:divide-x divide-stone-200">
        <div className="p-5">
          <p className="text-xs text-zinc-500">Listed Products</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-zinc-900 mt-1">
            {myProducts.length}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-zinc-500">Total Units in Stock</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-zinc-900 mt-1">
            {totalUnitsInStock}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-zinc-500">Customer Orders</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-zinc-900 mt-1">
            {artisanOrders.length}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-8 flex items-center gap-1 p-1 bg-[#EFECE5] rounded-lg w-fit">
        {(
          [
            { id: 'inventory', label: 'Product Inventory' },
            { id: 'orders', label: 'Incoming Orders' },
            { id: 'studio', label: 'Workshop Profile' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === t.id
                ? 'bg-white text-zinc-900 shadow-sm'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {activeTab === 'inventory' && (
          <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
            {myProducts.length === 0 ? (
              <div className="p-12 text-center">
                <h2 className="font-display text-xl font-semibold text-zinc-900 mb-2">
                  No crafts listed yet
                </h2>
                <p className="text-sm text-zinc-600 mb-5">
                  Upload your first handicraft item with pricing and available stock.
                </p>
                <button
                  type="button"
                  onClick={openNewProductModal}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162C49]"
                >
                  Add First Handicraft
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-stone-200 text-xs text-zinc-500">
                      <th className="py-3 px-4 font-medium">Handicraft</th>
                      <th className="py-3 px-4 font-medium">Category</th>
                      <th className="py-3 px-4 font-medium text-right">Price</th>
                      <th className="py-3 px-4 font-medium text-center">Stock</th>
                      <th className="py-3 px-4 font-medium">Visibility</th>
                      <th className="py-3 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 text-sm">
                    {myProducts.map((prod) => (
                      <tr key={prod.id} className="hover:bg-stone-50/70">
                        <td className="py-3 px-4 font-medium text-zinc-900 max-w-xs truncate">
                          {prod.title}
                        </td>
                        <td className="py-3 px-4 text-xs text-zinc-600">{prod.category}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-zinc-900">
                          {(() => {
                            const pricing = getProductPricing(prod);
                            return (
                              <div>
                                <span>₹{pricing.effectivePrice.toLocaleString('en-IN')}</span>
                                {pricing.hasDiscount && (
                                  <span className="ml-1.5 text-xs text-zinc-400 line-through">
                                    ₹{pricing.originalPrice.toLocaleString('en-IN')}
                                  </span>
                                )}
                              </div>
                            );
                          })()}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleAdjustStock(prod, -1)}
                              aria-label="Decrease stock"
                              className="p-1 border border-stone-200 rounded hover:bg-stone-100"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="font-mono tabular-nums w-8 text-center text-xs font-medium">
                              {prod.stock}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleAdjustStock(prod, 1)}
                              aria-label="Increase stock"
                              className="p-1 border border-stone-200 rounded hover:bg-stone-100"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <button
                            type="button"
                            onClick={() => handleToggleProductStatus(prod)}
                            className={`font-medium hover:underline ${
                              prod.status === 'available'
                                ? 'text-emerald-700'
                                : 'text-zinc-500'
                            }`}
                          >
                            {prod.status === 'available' ? 'Available' : 'Archived'}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditProductModal(prod)}
                              aria-label={`Edit ${prod.title}`}
                              className="p-1.5 text-zinc-500 hover:text-[#1E3A5F]"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(prod)}
                              aria-label={`Delete ${prod.title}`}
                              className="p-1.5 text-zinc-400 hover:text-red-600"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'orders' && (
          <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
            {artisanOrders.length === 0 ? (
              <div className="p-12 text-center">
                <h2 className="font-display text-xl font-semibold text-zinc-900 mb-2">
                  No incoming orders yet
                </h2>
                <p className="text-sm text-zinc-600">
                  Customer orders containing your studio&apos;s products will appear here for confirmation and dispatch.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-stone-200 text-xs text-zinc-500">
                      <th className="py-3 px-4 font-medium">Order ID</th>
                      <th className="py-3 px-4 font-medium">Buyer &amp; Destination</th>
                      <th className="py-3 px-4 font-medium">Your Items</th>
                      <th className="py-3 px-4 font-medium text-right">Order Total</th>
                      <th className="py-3 px-4 font-medium">Fulfillment Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 text-sm">
                    {artisanOrders.map((order) => {
                      const myItems = order.items.filter(
                        (i) => i.artisanId === currentUser.uid
                      );
                      const isTerminal =
                        order.status === 'delivered' || order.status === 'cancelled';

                      return (
                        <tr key={order.id} className="hover:bg-stone-50/70">
                          <td className="py-3 px-4 font-mono text-xs text-zinc-700">
                            #{order.id.slice(0, 12)}
                          </td>
                          <td className="py-3 px-4 text-xs">
                            <p className="font-medium text-zinc-900">{order.customerName}</p>
                            <p className="text-zinc-500">
                              {order.city}, {order.postalCode} · {order.phone}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-xs text-zinc-700">
                            {myItems.map((it) => `${it.quantity}× ${it.title}`).join(', ')}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-zinc-900">
                            ₹{order.totalAmount.toLocaleString('en-IN')}
                          </td>
                          <td className="py-3 px-4">
                            {isTerminal ? (
                              <span className="text-xs font-medium capitalize text-zinc-600">
                                {order.status}
                              </span>
                            ) : (
                              <select
                                value={order.status}
                                onChange={(e) =>
                                  handleUpdateOrderStatus(order, e.target.value as OrderStatus)
                                }
                                aria-label="Update order status"
                                className="px-2.5 py-1 text-xs border border-stone-200 rounded-md bg-white text-zinc-800"
                              >
                                <option value="placed">Placed</option>
                                <option value="confirmed">Confirmed</option>
                                <option value="shipped">Shipped</option>
                                <option value="delivered">Delivered</option>
                                <option value="cancelled">Cancelled</option>
                              </select>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'studio' && (
          <div className="bg-white border border-stone-200 rounded-xl p-6 max-w-2xl">
            <h2 className="font-display text-xl font-semibold text-zinc-900 mb-4">
              Update Workshop Details
            </h2>
            <form onSubmit={handleSaveStudio} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Studio Name
                  </label>
                  <input
                    type="text"
                    required
                    value={studioName}
                    onChange={(e) => setStudioName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Artisan Name
                  </label>
                  <input
                    type="text"
                    required
                    value={artisanName}
                    onChange={(e) => setArtisanName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg"
                  />
                </div>
              </div>
              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Village
                  </label>
                  <input
                    type="text"
                    required
                    value={village}
                    onChange={(e) => setVillage(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    District
                  </label>
                  <input
                    type="text"
                    required
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    State
                  </label>
                  <input
                    type="text"
                    required
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Specialty
                </label>
                <select
                  value={craftSpecialty}
                  onChange={(e) => setCraftSpecialty(e.target.value as CraftCategory)}
                  className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg bg-white"
                >
                  {CRAFT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Bio
                </label>
                <textarea
                  rows={3}
                  required
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg"
                />
              </div>
              {studioError && (
                <p className="text-xs text-red-700">{studioError}</p>
              )}
              <button
                type="submit"
                disabled={savingStudio}
                className="px-5 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162C49]"
              >
                {savingStudio ? 'Saving...' : 'Save Studio Profile'}
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Product Create / Edit Modal */}
      {productModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-stone-200 rounded-xl max-w-xl w-full p-6 my-auto">
            <div className="flex items-center justify-between pb-4 border-b border-stone-200 mb-5">
              <h2 className="font-display text-xl font-semibold text-zinc-900">
                {editingProduct ? 'Edit Handicraft' : 'Upload New Handicraft'}
              </h2>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                aria-label="Close modal"
                className="p-1.5 text-zinc-500 hover:text-zinc-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Product Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Hand-Painted Terracotta Kurja Pitcher"
                  className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as CraftCategory)}
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg bg-white"
                  >
                    {CRAFT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Original Price (₹)
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Discount Price (₹)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={discountPrice}
                    onChange={(e) => setDiscountPrice(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Stock Qty
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Materials
                  </label>
                  <input
                    type="text"
                    required
                    value={materials}
                    onChange={(e) => setMaterials(e.target.value)}
                    placeholder="e.g. River clay, natural mineral slip"
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg"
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
                    placeholder="e.g. 22 cm × 14 cm"
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Studio Photography Preset
                </label>
                <select
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg bg-white"
                >
                  {CRAFT_IMAGE_PRESETS.map((preset) => (
                    <option key={preset.url} value={preset.url}>
                      {preset.label}
                    </option>
                  ))}
                </select>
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
                  placeholder="Describe the craftsmanship, finishing process, and care notes..."
                  className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg"
                />
              </div>

              {productError && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {productError}
                </p>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-zinc-700 border border-stone-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="px-5 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162C49] disabled:opacity-50"
                >
                  {savingProduct
                    ? 'Saving...'
                    : editingProduct
                      ? 'Save Changes'
                      : 'Publish Listing'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
