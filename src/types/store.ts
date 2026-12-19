export type StorageMode = 'postgres' | 'local-json';
export type InquiryType = 'PREGUNTA' | 'QUEJA';
export type OrderStatus = 'PENDIENTE' | 'PAGADO' | 'ENVIADO' | 'CANCELADO';
export type CustomOrderStatus = 'PENDIENTE' | 'EN_PROCESO' | 'COMPLETADO';

export interface StoreConfig {
  noticeText: string;
  noticeActive: boolean;
  whatsappPhone?: string;
  categories?: string[];
  aboutTitle?: string;
  aboutText?: string;
  aboutImageUrl?: string | null;
  theme?: string;
  instagramUrl?: string | null;
  tiktokUrl?: string | null;
  spotifyUrl?: string | null;
  sizeGuide?: string | null;
  shippingLocalPrice?: number;
  shippingNationalPrice?: number;
  freeShippingThreshold?: number;
}

export interface CarouselSlide {
  id: string;
  imageUrl: string;
  title?: string | null;
  subtitle?: string | null;
  order?: number;
}

export interface Product {
  id: string;
  name: string;
  price: number;
  compareAtPrice?: number | null;
  artist: string;
  category: string;
  imageUrl: string;
  galleryUrls?: string[];
  sizes: string[];
  observations?: string | null;
  inStock: boolean;
  isNew: boolean;
}

export interface Inquiry {
  id: string;
  type: InquiryType;
  name: string;
  contact?: string | null;
  message: string;
  resolved: boolean;
  createdAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  discountPercent: number;
  active: boolean;
  createdAt: string;
}

export interface ValidatedCoupon {
  code: string;
  discountPercent: number;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  order: number;
}

export interface OrderItem {
  productId: string;
  name: string;
  size: string;
  quantity: number;
  unitPrice: number;
}

export interface Order {
  id: string;
  customerName: string;
  postalCode?: string | null;
  paymentMethod: string;
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  couponCode?: string | null;
  shippingCost?: number | null;
  total: number;
  status: OrderStatus;
  createdAt: string;
}

export interface CustomOrder {
  id: string;
  garmentType: string;
  size: string;
  color?: string | null;
  idea: string;
  referenceImageUrl?: string | null;
  customerName: string;
  contact?: string | null;
  status: CustomOrderStatus;
  createdAt: string;
}

export interface CartItem {
  product: Product;
  selectedSize: string;
  quantity: number;
}

export interface StoreDataResponse {
  config: StoreConfig;
  slides: CarouselSlide[];
  products: Product[];
  faqs: FaqItem[];
  hasActiveCoupons: boolean;
  storageMode: StorageMode;
}
