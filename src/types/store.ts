export type StorageMode = 'postgres' | 'local-json';

export interface StoreConfig {
  noticeText: string;
  noticeActive: boolean;
  whatsappPhone?: string;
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
  artist: string;
  category: string;
  imageUrl: string;
  sizes: string[];
  observations?: string | null;
  inStock: boolean;
  isNew: boolean;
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
  storageMode: StorageMode;
}
