export type CraftCategory =
  | 'Pottery'
  | 'Basketry'
  | 'Handloom'
  | 'Metalcraft'
  | 'Woodcraft'
  | 'Stone & Fiber';

export const CRAFT_CATEGORIES: CraftCategory[] = [
  'Pottery',
  'Basketry',
  'Handloom',
  'Metalcraft',
  'Woodcraft',
  'Stone & Fiber',
];

export const MAX_SELLING_PRICE = 499;

export const PRICE_FILTER_OPTIONS = [
  { maxPrice: 100, label: 'Under ₹100' },
  { maxPrice: 200, label: 'Under ₹200' },
  { maxPrice: 300, label: 'Under ₹300' },
  { maxPrice: 400, label: 'Under ₹400' },
  { maxPrice: 500, label: 'Under ₹500' },
] as const;

export type PriceFilterCeiling = (typeof PRICE_FILTER_OPTIONS)[number]['maxPrice'];

export type UserRole = 'customer' | 'artisan' | 'admin';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  phone?: string;
  address?: string;
  city?: string;
  postalCode?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ArtisanStudio {
  id: string;
  ownerUid: string;
  studioName: string;
  artisanName: string;
  village: string;
  district: string;
  state: string;
  craftSpecialty: CraftCategory;
  bio: string;
  status: 'active' | 'suspended';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface HandicraftProduct {
  id: string;
  artisanId: string;
  artisanName: string;
  studioName: string;
  originVillage: string;
  title: string;
  category: CraftCategory;
  price: number;
  originalPrice?: number;
  discountPrice?: number | null;
  stock: number;
  materials: string;
  dimensions?: string;
  description: string;
  imageUrl: string;
  status: 'available' | 'archived';
  createdAt?: unknown;
  updatedAt?: unknown;
  isStarterSeed?: boolean;
}

export function getProductPricing(product: {
  price: number;
  originalPrice?: number;
  discountPrice?: number | null;
}) {
  const originalPrice =
    typeof product.originalPrice === 'number' && product.originalPrice > 0
      ? product.originalPrice
      : product.price;
  const hasDiscount =
    typeof product.discountPrice === 'number' &&
    product.discountPrice > 0 &&
    product.discountPrice < originalPrice;
  const effectivePrice = hasDiscount ? product.discountPrice! : originalPrice;
  const discountPercent = hasDiscount
    ? Math.round(((originalPrice - effectivePrice) / originalPrice) * 100)
    : 0;

  return {
    originalPrice,
    effectivePrice,
    discountPrice: hasDiscount ? product.discountPrice! : null,
    hasDiscount,
    discountPercent,
  };
}

export interface CartItem {
  product: HandicraftProduct;
  quantity: number;
}

export interface OrderLineItem {
  productId: string;
  title: string;
  artisanId: string;
  artisanName: string;
  price: number;
  quantity: number;
  imageUrl: string;
}

export type OrderStatus = 'placed' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';

export interface Order {
  id: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
  paymentMethod: 'cod' | 'upi';
  items: OrderLineItem[];
  artisanIds: string[];
  totalAmount: number;
  status: OrderStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ViewMode = 'storefront' | 'artisans' | 'artisan-portal' | 'orders' | 'admin';
