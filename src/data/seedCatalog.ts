import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { ArtisanStudio, HandicraftProduct } from '../types';

export const HERO_WORKSHOP_IMAGE =
  '/src/assets/images/hero_rural_handicrafts_1796188048343.jpg';

export const CRAFT_IMAGE_PRESETS = [
  {
    label: 'Black-Fired Clay Pottery',
    url: '/src/assets/images/craft_clay_pottery_1796188048847.jpg',
    category: 'Pottery',
  },
  {
    label: 'Handwoven Cane & Bamboo Basketry',
    url: '/src/assets/images/craft_bamboo_basketry_1796188050825.jpg',
    category: 'Basketry',
  },
  {
    label: 'Indigo Dabu Handloom Textile',
    url: '/src/assets/images/craft_handloom_indigo_1796188049588.jpg',
    category: 'Handloom',
  },
  {
    label: 'Lost-Wax Dhokra Brassware',
    url: '/src/assets/images/craft_brass_dhokra_1796188050503.jpg',
    category: 'Metalcraft',
  },
  {
    label: 'Carved Rosewood & Turned Wood',
    url: '/src/assets/images/craft_wood_carving_1796188050349.jpg',
    category: 'Woodcraft',
  },
  {
    label: 'Heritage Stone & Banana Fiber',
    url: 'svg://stone-fiber',
    category: 'Stone & Fiber',
  },
] as const;

export const STARTER_ARTISANS: ArtisanStudio[] = [
  {
    id: 'artisan_nizamabad_clay',
    ownerUid: 'artisan_nizamabad_clay',
    studioName: 'Kumbhar Wada Pottery Collective',
    artisanName: 'Mahesh Prajapati',
    village: 'Nizamabad',
    district: 'Azamgarh',
    state: 'Uttar Pradesh',
    craftSpecialty: 'Pottery',
    bio: 'Fourth-generation black-clay potters firing alluvial river clay in smoke-sealed kilns and hand-etching geometric motifs with bamboo styluses.',
    status: 'active',
  },
  {
    id: 'artisan_barpeta_cane',
    ownerUid: 'artisan_barpeta_cane',
    studioName: 'Brahmaputra Reed & Cane Guild',
    artisanName: 'Bina Das',
    village: 'Barpeta',
    district: 'Barpeta',
    state: 'Assam',
    craftSpecialty: 'Basketry',
    bio: 'Women-led weaving cooperative harvesting seasoned hill bamboo and river cane, finished with smoke-cured structural rims for daily storage.',
    status: 'active',
  },
  {
    id: 'artisan_akola_indigo',
    ownerUid: 'artisan_akola_indigo',
    studioName: 'Neelrang Dabu Workshop',
    artisanName: 'Abdul Rahim Khatri',
    village: 'Akola',
    district: 'Chittorgarh',
    state: 'Rajasthan',
    craftSpecialty: 'Handloom',
    bio: 'Natural indigo vat dyers practicing centuries-old mud-resist hand-block printing on unbleached pit-loom cotton using carved teak blocks.',
    status: 'active',
  },
  {
    id: 'artisan_bastar_dhokra',
    ownerUid: 'artisan_bastar_dhokra',
    studioName: 'Kondagaon Lost-Wax Foundry',
    artisanName: 'Sukdev Baghel',
    village: 'Kondagaon',
    district: 'Kondagaon',
    state: 'Chhattisgarh',
    craftSpecialty: 'Metalcraft',
    bio: 'Traditional Ghadwa metalcasters shaping beeswax threads over river-clay cores to cast heirloom Dhokra brass oil lamps and tribal figurines.',
    status: 'active',
  },
  {
    id: 'artisan_saharanpur_wood',
    ownerUid: 'artisan_saharanpur_wood',
    studioName: 'Vriksha Carving Studio',
    artisanName: 'Imran Siddiqui',
    village: 'Chilkana',
    district: 'Saharanpur',
    state: 'Uttar Pradesh',
    craftSpecialty: 'Woodcraft',
    bio: 'Seasoned Indian rosewood carvers specializing in pierced floral jaali latticework and lathe-turned culinary bowls finished with raw beeswax.',
    status: 'active',
  },
  {
    id: 'artisan_trichy_fiber',
    ownerUid: 'artisan_trichy_fiber',
    studioName: 'Kaveri Banana Fiber & Stone Loom',
    artisanName: 'Meenakshi Sundaram',
    village: 'Lalgudi',
    district: 'Tiruchirappalli',
    state: 'Tamil Nadu',
    craftSpecialty: 'Stone & Fiber',
    bio: 'Rural agrarian artisans transforming sun-dried banana pseudostem fibers and carved soapstone into durable table linens and incense vessels.',
    status: 'active',
  },
];

export const STARTER_PRODUCTS: HandicraftProduct[] = [
  {
    id: 'prod_black_clay_vessel',
    artisanId: 'artisan_nizamabad_clay',
    artisanName: 'Mahesh Prajapati',
    studioName: 'Kumbhar Wada Pottery Collective',
    originVillage: 'Nizamabad, UP',
    title: 'Smoke-Fired Etched Clay Water Vessels (Pair)',
    category: 'Pottery',
    originalPrice: 249,
    discountPrice: 179,
    price: 179,
    stock: 14,
    materials: 'Alluvial clay, mustard oil burnish, natural mineral slip',
    dimensions: '18 cm × 16 cm & 22 cm × 14 cm',
    description:
      'Wheel-thrown earthenware vessels cured in a reduced-oxygen paddy-husk kiln to achieve a deep charcoal finish, then hand-incised with geometric chevron bands.',
    imageUrl: '/src/assets/images/craft_clay_pottery_1796188048847.jpg',
    status: 'available',
    isStarterSeed: true,
  },
  {
    id: 'prod_assam_cane_baskets',
    artisanId: 'artisan_barpeta_cane',
    artisanName: 'Bina Das',
    studioName: 'Brahmaputra Reed & Cane Guild',
    originVillage: 'Barpeta, Assam',
    title: 'Handwoven Split-Cane & Bamboo Storage Baskets',
    category: 'Basketry',
    originalPrice: 349,
    discountPrice: 249,
    price: 249,
    stock: 9,
    materials: 'Seasoned Assam cane, split hill bamboo, charcoal-dyed binding',
    dimensions: '32 cm cube & 26 cm round',
    description:
      'Tightly plaited storage baskets reinforced with double-wrapped cane handles and geometric rim stitching designed to last for decades of household use.',
    imageUrl: '/src/assets/images/craft_bamboo_basketry_1796188050825.jpg',
    status: 'available',
    isStarterSeed: true,
  },
  {
    id: 'prod_indigo_dabu_stole',
    artisanId: 'artisan_akola_indigo',
    artisanName: 'Abdul Rahim Khatri',
    studioName: 'Neelrang Dabu Workshop',
    originVillage: 'Akola, Rajasthan',
    title: 'Natural Indigo Dabu Mud-Resist Handloom Stole',
    category: 'Handloom',
    originalPrice: 449,
    discountPrice: 349,
    price: 349,
    stock: 18,
    materials: '100% handspun cotton, fermented indigo dye, black river mud',
    dimensions: '200 cm × 65 cm',
    description:
      'Hand-printed using carved teakwood blocks dipped in clay resist paste and submerged in organic indigo vats, finished with hand-knotted warp tassels.',
    imageUrl: '/src/assets/images/craft_handloom_indigo_1796188049588.jpg',
    status: 'available',
    isStarterSeed: true,
  },
  {
    id: 'prod_dhokra_peacock_lamp',
    artisanId: 'artisan_bastar_dhokra',
    artisanName: 'Sukdev Baghel',
    studioName: 'Kondagaon Lost-Wax Foundry',
    originVillage: 'Kondagaon, Chhattisgarh',
    title: 'Lost-Wax Dhokra Brass Peacock Oil Lamp & Figurine',
    category: 'Metalcraft',
    originalPrice: 599,
    discountPrice: 489,
    price: 489,
    stock: 6,
    materials: 'Recycled bell-metal brass, beeswax mold, river clay core',
    dimensions: '24 cm height × 12 cm base',
    description:
      'Individually cast using the non-ferrous cire perdue lost-wax technique; each mold is broken after casting, making every brass piece strictly one of a kind.',
    imageUrl: '/src/assets/images/craft_brass_dhokra_1796188050503.jpg',
    status: 'available',
    isStarterSeed: true,
  },
  {
    id: 'prod_rosewood_keepsake_box',
    artisanId: 'artisan_saharanpur_wood',
    artisanName: 'Imran Siddiqui',
    studioName: 'Vriksha Carving Studio',
    originVillage: 'Chilkana, UP',
    title: 'Hand-Carved Rosewood Floral Keepsake Box & Bowls',
    category: 'Woodcraft',
    originalPrice: 499,
    discountPrice: 399,
    price: 399,
    stock: 8,
    materials: 'Reclaimed Sheesham rosewood, solid brass clasp, beeswax finish',
    dimensions: '25 cm × 16 cm × 11 cm box',
    description:
      'Deeply undercut vine and blossom reliefs hand-chiseled into seasoned rosewood, paired with three lathe-turned tasting bowls conditioned in cold-pressed oil.',
    imageUrl: '/src/assets/images/craft_wood_carving_1796188050349.jpg',
    status: 'available',
    isStarterSeed: true,
  },
  {
    id: 'prod_kaveri_banana_fiber',
    artisanId: 'artisan_trichy_fiber',
    artisanName: 'Meenakshi Sundaram',
    studioName: 'Kaveri Banana Fiber & Stone Loom',
    originVillage: 'Lalgudi, Tiruchirappalli',
    title: 'Kaveri Banana-Fiber Table Runner & Soapstone Trivet',
    category: 'Stone & Fiber',
    originalPrice: 149,
    discountPrice: 89,
    price: 89,
    stock: 12,
    materials: 'Extracted banana stem fiber, unbleached cotton warp, soapstone',
    dimensions: '180 cm × 35 cm runner + 15 cm trivet',
    description:
      'Woven on traditional pit looms in Tiruchirappalli district from golden sun-cured banana bark fibers and paired with a hand-turned heat-safe soapstone trivet.',
    imageUrl: 'svg://stone-fiber',
    status: 'available',
    isStarterSeed: true,
  },
];

export async function seedInitialMarketplaceData(): Promise<void> {
  const batch = writeBatch(db);
  for (const artisan of STARTER_ARTISANS) {
    const ref = doc(db, 'artisans', artisan.id);
    batch.set(ref, {
      id: artisan.id,
      ownerUid: artisan.ownerUid,
      studioName: artisan.studioName,
      artisanName: artisan.artisanName,
      village: artisan.village,
      district: artisan.district,
      state: artisan.state,
      craftSpecialty: artisan.craftSpecialty,
      bio: artisan.bio,
      status: artisan.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const product of STARTER_PRODUCTS) {
    const ref = doc(db, 'products', product.id);
    batch.set(ref, {
      id: product.id,
      artisanId: product.artisanId,
      artisanName: product.artisanName,
      studioName: product.studioName,
      originVillage: product.originVillage,
      title: product.title,
      category: product.category,
      price: product.price,
      originalPrice: product.originalPrice ?? product.price,
      discountPrice: product.discountPrice ?? null,
      stock: product.stock,
      materials: product.materials,
      dimensions: product.dimensions || '',
      description: product.description,
      imageUrl: product.imageUrl,
      status: product.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'artisans+products');
  }
}

export async function migrateLegacyStarterPrices(
  existingProducts: HandicraftProduct[]
): Promise<boolean> {
  const starterById = new Map(STARTER_PRODUCTS.map((p) => [p.id, p]));
  const toMigrate = existingProducts.filter(
    (p) =>
      !p.isStarterSeed &&
      starterById.has(p.id) &&
      (p.price >= 500 || (p.originalPrice === undefined && p.discountPrice === undefined))
  );

  if (toMigrate.length === 0) return false;

  const batch = writeBatch(db);
  for (const prod of toMigrate) {
    const updated = starterById.get(prod.id)!;
    batch.update(doc(db, 'products', prod.id), {
      originalPrice: updated.originalPrice ?? updated.price,
      discountPrice: updated.discountPrice ?? null,
      price: updated.price,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'products');
  }
}
