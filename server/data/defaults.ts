export interface StoreConfigRecord {
  id: number;
  noticeText: string;
  noticeActive: boolean;
  whatsappPhone: string;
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
  artist: string;
  category: string;
  imageUrl: string;
  sizes: string[];
  observations: string | null;
  inStock: boolean;
  isNew: boolean;
}

export const DEFAULT_PRODUCT_IMAGE =
  'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=600&q=80';

export const DEFAULT_CONFIG: StoreConfigRecord = {
  id: 1,
  noticeText: 'Envíos gratis superando los $40.000 — Entregas inmediatas en Merlo y envíos a todo el país',
  noticeActive: true,
  whatsappPhone: '5491100000000',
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
    artist: 'AIRBAG',
    category: 'PRENDAS',
    imageUrl:
      'https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?auto=format&fit=crop&w=600&q=80',
    sizes: ['S', 'M', 'L'],
    observations: 'Algodón peinado con estampa frente y dorso.',
    inStock: true,
    isNew: true,
  },
  {
    id: 'prod-2',
    name: 'Remera María Becerra Tour',
    price: 18000,
    artist: 'M. BECERRA',
    category: 'PRENDAS',
    imageUrl:
      'https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=600&q=80',
    sizes: ['S', 'M', 'L', 'XL'],
    observations: 'Corte oversize, estampa DTF alta definición.',
    inStock: true,
    isNew: true,
  },
  {
    id: 'prod-3',
    name: 'Buzo Canguro Airbag Club de la Pelea',
    price: 28000,
    artist: 'AIRBAG',
    category: 'BUZOS',
    imageUrl:
      'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=600&q=80',
    sizes: ['M', 'L', 'XL'],
    observations: 'Frisa invisible pesada, capucha forrada.',
    inStock: true,
    isNew: false,
  },
];
