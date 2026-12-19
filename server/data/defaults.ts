export type InquiryType = 'PREGUNTA' | 'QUEJA';
export type OrderStatus = 'PENDIENTE' | 'PAGADO' | 'ENVIADO' | 'CANCELADO';
export type CustomOrderStatus = 'PENDIENTE' | 'EN_PROCESO' | 'COMPLETADO';

export const DEFAULT_CATEGORIES: string[] = [
  'AIRBAG',
  'M. BECERRA',
  'PERSONALIZADO',
  'BUZOS',
  'ACCESORIOS',
];

export const DEFAULT_INSTAGRAM_URL =
  'https://www.instagram.com/emilyystore_?fqnt=ZXhqMzdjamI1dDY5';

export const VALID_THEMES = [
  'rose-y2k',
  'violet-pop',
  'cyber-cherry',
  'midnight-gold',
  'electric-cyan',
  'emerald-stage',
  'sunset-tour',
  'chrome-street',
  'crimson-rock',
  'velvet-blush',
] as const;

export type ThemeId = (typeof VALID_THEMES)[number];

export interface StoreConfigRecord {
  id: number;
  noticeText: string;
  noticeActive: boolean;
  whatsappPhone: string;
  categories: string[];
  aboutTitle: string;
  aboutText: string;
  aboutImageUrl: string | null;
  theme: string;
  instagramUrl: string | null;
  tiktokUrl: string | null;
  spotifyUrl: string | null;
  sizeGuide: string | null;
  shippingLocalPrice: number;
  shippingNationalPrice: number;
  freeShippingThreshold: number;
}

export interface CarouselSlideRecord {
  id: string;
  imageUrl: string;
  title: string | null;
  subtitle: string | null;
  order: number;
}

export interface ProductRecord {
  id: string;
  name: string;
  price: number;
  compareAtPrice: number | null;
  artist: string;
  category: string;
  imageUrl: string;
  galleryUrls: string[];
  sizes: string[];
  observations: string | null;
  inStock: boolean;
  isNew: boolean;
}

export interface InquiryRecord {
  id: string;
  type: InquiryType;
  name: string;
  contact: string | null;
  message: string;
  resolved: boolean;
  createdAt: string;
}

export interface CouponRecord {
  id: string;
  code: string;
  discountPercent: number;
  active: boolean;
  createdAt: string;
}

export interface FaqItemRecord {
  id: string;
  question: string;
  answer: string;
  order: number;
}

export interface OrderItemRecord {
  productId: string;
  name: string;
  size: string;
  quantity: number;
  unitPrice: number;
}

export interface OrderRecord {
  id: string;
  customerName: string;
  postalCode: string | null;
  paymentMethod: string;
  items: OrderItemRecord[];
  subtotal: number;
  discountAmount: number;
  couponCode: string | null;
  shippingCost: number | null;
  total: number;
  status: OrderStatus;
  createdAt: string;
}

export interface CustomOrderRecord {
  id: string;
  garmentType: string;
  size: string;
  color: string | null;
  idea: string;
  referenceImageUrl: string | null;
  customerName: string;
  contact: string | null;
  status: CustomOrderStatus;
  createdAt: string;
}

export const DEFAULT_PRODUCT_IMAGE =
  'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=600&q=80';

export const DEFAULT_CONFIG: StoreConfigRecord = {
  id: 1,
  noticeText:
    'Envíos gratis superando los $40.000 — Entregas inmediatas en Merlo y envíos a todo el país',
  noticeActive: true,
  whatsappPhone: '5491100000000',
  categories: [...DEFAULT_CATEGORIES],
  aboutTitle: '¿Quiénes somos?',
  aboutText:
    'Somos EMILYY STORE, una tienda dedicada al merchandising de tus artistas favoritos y prendas personalizadas. Trabajamos con entregas inmediatas en Merlo y envíos a todo el país.',
  aboutImageUrl: null,
  theme: 'rose-y2k',
  instagramUrl: DEFAULT_INSTAGRAM_URL,
  tiktokUrl: null,
  spotifyUrl: null,
  sizeGuide: null,
  shippingLocalPrice: 7000,
  shippingNationalPrice: 7000,
  freeShippingThreshold: 40000,
};

export const DEFAULT_SLIDES: CarouselSlideRecord[] = [
  {
    id: 'slide-1',
    imageUrl:
      'https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?auto=format&fit=crop&w=1200&q=80',
    title: 'NUEVA COLECCIÓN ARTISTAS',
    subtitle: 'Airbag • María Becerra • Personalizados',
    order: 0,
  },
  {
    id: 'slide-2',
    imageUrl:
      'https://images.unsplash.com/photo-1459749411175-04bf5292ceea?auto=format&fit=crop&w=1200&q=80',
    title: 'EDICIÓN RECITALES 2026',
    subtitle: 'Stock listo para entrega inmediata',
    order: 1,
  },
];

export const DEFAULT_PRODUCTS: ProductRecord[] = [
  {
    id: 'prod-1',
    name: 'Top Sardelli 96',
    price: 12500,
    compareAtPrice: null,
    artist: 'AIRBAG',
    category: 'PRENDAS',
    imageUrl:
      'https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?auto=format&fit=crop&w=600&q=80',
    galleryUrls: [],
    sizes: ['S', 'M', 'L'],
    observations: 'Algodón peinado con estampa frente y dorso.',
    inStock: true,
    isNew: true,
  },
  {
    id: 'prod-2',
    name: 'Remera María Becerra Tour',
    price: 18000,
    compareAtPrice: null,
    artist: 'M. BECERRA',
    category: 'PRENDAS',
    imageUrl:
      'https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=600&q=80',
    galleryUrls: [],
    sizes: ['S', 'M', 'L', 'XL'],
    observations: 'Corte oversize, estampa DTF alta definición.',
    inStock: true,
    isNew: true,
  },
  {
    id: 'prod-3',
    name: 'Buzo Canguro Airbag Club de la Pelea',
    price: 28000,
    compareAtPrice: null,
    artist: 'AIRBAG',
    category: 'BUZOS',
    imageUrl:
      'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=600&q=80',
    galleryUrls: [],
    sizes: ['M', 'L', 'XL'],
    observations: 'Frisa invisible pesada, capucha forrada.',
    inStock: true,
    isNew: false,
  },
];
