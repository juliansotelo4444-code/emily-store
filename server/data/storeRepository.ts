import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';
import {
  CarouselSlideRecord,
  CouponRecord,
  CustomOrderRecord,
  CustomOrderStatus,
  DEFAULT_CONFIG,
  DEFAULT_PRODUCTS,
  DEFAULT_SLIDES,
  FaqItemRecord,
  InquiryRecord,
  InquiryType,
  OrderItemRecord,
  OrderRecord,
  OrderStatus,
  ProductRecord,
  StoreConfigRecord,
} from './defaults.js';

export type StorageMode = 'postgres' | 'local-json';

export class ConflictError extends Error {
  status = 409;
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}

export interface StoreDataPayload {
  config: StoreConfigRecord;
  slides: CarouselSlideRecord[];
  products: ProductRecord[];
  faqs: FaqItemRecord[];
  hasActiveCoupons: boolean;
  storageMode: StorageMode;
}

export interface UpdateConfigInput {
  noticeText?: string;
  noticeActive?: boolean;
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

export interface CreateSlideInput {
  imageUrl: string;
  title?: string | null;
  subtitle?: string | null;
  order?: number;
}

export interface CreateProductInput {
  name: string;
  price: number;
  compareAtPrice?: number | null;
  artist: string;
  category: string;
  imageUrl: string;
  galleryUrls?: string[];
  sizes: string[];
  observations?: string | null;
  inStock?: boolean;
  isNew?: boolean;
}

export interface UpdateProductInput {
  name?: string;
  price?: number;
  compareAtPrice?: number | null;
  artist?: string;
  category?: string;
  imageUrl?: string;
  galleryUrls?: string[];
  sizes?: string[];
  observations?: string | null;
  inStock?: boolean;
  isNew?: boolean;
}

export interface CreateInquiryInput {
  type: InquiryType;
  name: string;
  contact?: string | null;
  message: string;
}

export interface CreateCouponInput {
  code: string;
  discountPercent: number;
  active?: boolean;
}

export interface UpdateCouponInput {
  active?: boolean;
  discountPercent?: number;
}

export interface CreateFaqInput {
  question: string;
  answer: string;
}

export interface CreateOrderInput {
  customerName: string;
  postalCode?: string | null;
  paymentMethod: string;
  items: OrderItemRecord[];
  subtotal: number;
  discountAmount: number;
  couponCode?: string | null;
  shippingCost?: number | null;
  total: number;
}

export interface CreateCustomOrderInput {
  garmentType: string;
  size: string;
  color?: string | null;
  idea: string;
  referenceImageUrl?: string | null;
  customerName: string;
  contact?: string | null;
}

interface LocalDatabaseSchema {
  config: StoreConfigRecord;
  slides: CarouselSlideRecord[];
  products: ProductRecord[];
  inquiries: InquiryRecord[];
  coupons: CouponRecord[];
  faqs: FaqItemRecord[];
  orders: OrderRecord[];
  customOrders: CustomOrderRecord[];
}

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const LOCAL_DB_PATH = process.env.VERCEL
  ? path.join('/tmp', 'emilyy-local-db.json')
  : path.join(currentDir, 'local-db.json');

const globalForPrisma = globalThis as unknown as {
  __emilyyPrisma?: PrismaClient;
};

let localQueue: Promise<unknown> = Promise.resolve();

function hasConfiguredPostgres(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  return Boolean(
    url &&
      !url.includes('ep-host.neon.tech') &&
      !url.includes('usuario:password')
  );
}

export function getStorageMode(): StorageMode {
  return hasConfiguredPostgres() ? 'postgres' : 'local-json';
}

function getPrismaClient(): PrismaClient {
  if (!globalForPrisma.__emilyyPrisma) {
    globalForPrisma.__emilyyPrisma = new PrismaClient();
  }
  return globalForPrisma.__emilyyPrisma;
}

function isPrismaErrorCode(err: unknown, code: string): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: string }).code === code
  );
}

function createInitialLocalDb(): LocalDatabaseSchema {
  return {
    config: {
      ...DEFAULT_CONFIG,
      categories: [...DEFAULT_CONFIG.categories],
    },
    slides: DEFAULT_SLIDES.map((s) => ({ ...s })),
    products: DEFAULT_PRODUCTS.map((p) => ({
      ...p,
      sizes: [...p.sizes],
      galleryUrls: [...p.galleryUrls],
    })),
    inquiries: [],
    coupons: [],
    faqs: [],
    orders: [],
    customOrders: [],
  };
}

function mapInquiryRow(row: {
  id: string;
  type: string;
  name: string;
  contact: string | null;
  message: string;
  resolved: boolean;
  createdAt: Date;
}): InquiryRecord {
  return {
    id: row.id,
    type: row.type === 'QUEJA' ? 'QUEJA' : 'PREGUNTA',
    name: row.name,
    contact: row.contact,
    message: row.message,
    resolved: row.resolved,
    createdAt: row.createdAt.toISOString(),
  };
}

function mapCouponRow(row: {
  id: string;
  code: string;
  discountPercent: number;
  active: boolean;
  createdAt: Date;
}): CouponRecord {
  return {
    id: row.id,
    code: row.code,
    discountPercent: row.discountPercent,
    active: row.active,
    createdAt: row.createdAt.toISOString(),
  };
}

function normalizeOrderStatus(status: string): OrderStatus {
  if (
    status === 'PAGADO' ||
    status === 'ENVIADO' ||
    status === 'CANCELADO'
  ) {
    return status;
  }
  return 'PENDIENTE';
}

function mapOrderRow(row: {
  id: string;
  customerName: string;
  postalCode: string | null;
  paymentMethod: string;
  itemsJson: string;
  subtotal: number;
  discountAmount: number;
  couponCode: string | null;
  shippingCost: number | null;
  total: number;
  status: string;
  createdAt: Date;
}): OrderRecord {
  let items: OrderItemRecord[] = [];
  try {
    const parsed = JSON.parse(row.itemsJson);
    if (Array.isArray(parsed)) items = parsed;
  } catch {
    items = [];
  }
  return {
    id: row.id,
    customerName: row.customerName,
    postalCode: row.postalCode,
    paymentMethod: row.paymentMethod,
    items,
    subtotal: row.subtotal,
    discountAmount: row.discountAmount,
    couponCode: row.couponCode,
    shippingCost: row.shippingCost,
    total: row.total,
    status: normalizeOrderStatus(row.status),
    createdAt: row.createdAt.toISOString(),
  };
}

function normalizeCustomOrderStatus(status: string): CustomOrderStatus {
  if (status === 'EN_PROCESO' || status === 'COMPLETADO') {
    return status;
  }
  return 'PENDIENTE';
}

function mapCustomOrderRow(row: {
  id: string;
  garmentType: string;
  size: string;
  color: string | null;
  idea: string;
  referenceImageUrl: string | null;
  customerName: string;
  contact: string | null;
  status: string;
  createdAt: Date;
}): CustomOrderRecord {
  return {
    id: row.id,
    garmentType: row.garmentType,
    size: row.size,
    color: row.color,
    idea: row.idea,
    referenceImageUrl: row.referenceImageUrl,
    customerName: row.customerName,
    contact: row.contact,
    status: normalizeCustomOrderStatus(row.status),
    createdAt: row.createdAt.toISOString(),
  };
}

async function readLocalDb(): Promise<LocalDatabaseSchema> {
  try {
    const raw = await fs.readFile(LOCAL_DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LocalDatabaseSchema>;
    const defaults = createInitialLocalDb();
    return {
      config: {
        ...defaults.config,
        ...(parsed.config ?? {}),
        categories: Array.isArray(parsed.config?.categories)
          ? parsed.config.categories
          : defaults.config.categories,
        id: 1,
      },
      slides: Array.isArray(parsed.slides) ? parsed.slides : defaults.slides,
      products: Array.isArray(parsed.products)
        ? parsed.products.map((p) => ({
            ...p,
            compareAtPrice: p.compareAtPrice ?? null,
            galleryUrls: Array.isArray(p.galleryUrls) ? p.galleryUrls : [],
          }))
        : defaults.products,
      inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : [],
      coupons: Array.isArray(parsed.coupons) ? parsed.coupons : [],
      faqs: Array.isArray(parsed.faqs) ? parsed.faqs : [],
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      customOrders: Array.isArray(parsed.customOrders) ? parsed.customOrders : [],
    };
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code === 'ENOENT') {
      const initial = createInitialLocalDb();
      await writeLocalDb(initial);
      return initial;
    }
    throw err;
  }
}

async function writeLocalDb(data: LocalDatabaseSchema): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_DB_PATH), { recursive: true });
  await fs.writeFile(LOCAL_DB_PATH, JSON.stringify(data, null, 2), 'utf8');
}

function withLocalLock<T>(fn: () => Promise<T>): Promise<T> {
  const task = localQueue.then(fn, fn);
  localQueue = task.then(
    () => undefined,
    () => undefined
  );
  return task;
}

export async function getStoreData(): Promise<StoreDataPayload> {
  const storageMode = getStorageMode();

  if (storageMode === 'postgres') {
    const prisma = getPrismaClient();
    const [config, slides, products, faqs, activeCouponCount] = await Promise.all([
      prisma.storeConfig.upsert({
        where: { id: 1 },
        update: {},
        create: {
          id: 1,
          noticeText: DEFAULT_CONFIG.noticeText,
          noticeActive: DEFAULT_CONFIG.noticeActive,
          whatsappPhone: DEFAULT_CONFIG.whatsappPhone,
          categories: DEFAULT_CONFIG.categories,
          aboutTitle: DEFAULT_CONFIG.aboutTitle,
          aboutText: DEFAULT_CONFIG.aboutText,
          aboutImageUrl: DEFAULT_CONFIG.aboutImageUrl,
          theme: DEFAULT_CONFIG.theme,
          instagramUrl: DEFAULT_CONFIG.instagramUrl,
          tiktokUrl: DEFAULT_CONFIG.tiktokUrl,
          spotifyUrl: DEFAULT_CONFIG.spotifyUrl,
          sizeGuide: DEFAULT_CONFIG.sizeGuide,
          shippingLocalPrice: DEFAULT_CONFIG.shippingLocalPrice,
          shippingNationalPrice: DEFAULT_CONFIG.shippingNationalPrice,
          freeShippingThreshold: DEFAULT_CONFIG.freeShippingThreshold,
        },
      }),
      prisma.carouselSlide.findMany({ orderBy: { order: 'asc' } }),
      prisma.product.findMany({ orderBy: { createdAt: 'desc' } }),
      prisma.faqItem.findMany({
        orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
        select: { id: true, question: true, answer: true, order: true },
      }),
      prisma.coupon.count({ where: { active: true } }),
    ]);

    return {
      config,
      slides,
      products,
      faqs,
      hasActiveCoupons: activeCouponCount > 0,
      storageMode,
    };
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    const slides = [...db.slides].sort((a, b) => a.order - b.order);
    const faqs = [...db.faqs].sort((a, b) => a.order - b.order);
    const hasActiveCoupons = db.coupons.some((c) => c.active);
    return {
      config: db.config,
      slides,
      products: db.products,
      faqs,
      hasActiveCoupons,
      storageMode,
    };
  });
}

export async function updateConfig(
  input: UpdateConfigInput
): Promise<StoreConfigRecord> {
  const dataToUpdate: UpdateConfigInput = {};
  if (input.noticeText !== undefined) dataToUpdate.noticeText = input.noticeText;
  if (input.noticeActive !== undefined) dataToUpdate.noticeActive = input.noticeActive;
  if (input.whatsappPhone !== undefined) dataToUpdate.whatsappPhone = input.whatsappPhone;
  if (input.categories !== undefined) dataToUpdate.categories = input.categories;
  if (input.aboutTitle !== undefined) dataToUpdate.aboutTitle = input.aboutTitle;
  if (input.aboutText !== undefined) dataToUpdate.aboutText = input.aboutText;
  if (input.aboutImageUrl !== undefined) dataToUpdate.aboutImageUrl = input.aboutImageUrl;
  if (input.theme !== undefined) dataToUpdate.theme = input.theme;
  if (input.instagramUrl !== undefined) dataToUpdate.instagramUrl = input.instagramUrl;
  if (input.tiktokUrl !== undefined) dataToUpdate.tiktokUrl = input.tiktokUrl;
  if (input.spotifyUrl !== undefined) dataToUpdate.spotifyUrl = input.spotifyUrl;
  if (input.sizeGuide !== undefined) dataToUpdate.sizeGuide = input.sizeGuide;
  if (input.shippingLocalPrice !== undefined)
    dataToUpdate.shippingLocalPrice = input.shippingLocalPrice;
  if (input.shippingNationalPrice !== undefined)
    dataToUpdate.shippingNationalPrice = input.shippingNationalPrice;
  if (input.freeShippingThreshold !== undefined)
    dataToUpdate.freeShippingThreshold = input.freeShippingThreshold;

  if (getStorageMode() === 'postgres') {
    const prisma = getPrismaClient();
    return prisma.storeConfig.upsert({
      where: { id: 1 },
      update: dataToUpdate,
      create: {
        id: 1,
        noticeText: input.noticeText ?? DEFAULT_CONFIG.noticeText,
        noticeActive: input.noticeActive ?? DEFAULT_CONFIG.noticeActive,
        whatsappPhone: input.whatsappPhone ?? DEFAULT_CONFIG.whatsappPhone,
        categories: input.categories ?? DEFAULT_CONFIG.categories,
        aboutTitle: input.aboutTitle ?? DEFAULT_CONFIG.aboutTitle,
        aboutText: input.aboutText ?? DEFAULT_CONFIG.aboutText,
        aboutImageUrl: input.aboutImageUrl ?? DEFAULT_CONFIG.aboutImageUrl,
        theme: input.theme ?? DEFAULT_CONFIG.theme,
        instagramUrl:
          input.instagramUrl !== undefined
            ? input.instagramUrl
            : DEFAULT_CONFIG.instagramUrl,
        tiktokUrl: input.tiktokUrl ?? DEFAULT_CONFIG.tiktokUrl,
        spotifyUrl: input.spotifyUrl ?? DEFAULT_CONFIG.spotifyUrl,
        sizeGuide: input.sizeGuide ?? DEFAULT_CONFIG.sizeGuide,
        shippingLocalPrice:
          input.shippingLocalPrice ?? DEFAULT_CONFIG.shippingLocalPrice,
        shippingNationalPrice:
          input.shippingNationalPrice ?? DEFAULT_CONFIG.shippingNationalPrice,
        freeShippingThreshold:
          input.freeShippingThreshold ?? DEFAULT_CONFIG.freeShippingThreshold,
      },
    });
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    db.config = {
      ...db.config,
      ...dataToUpdate,
      id: 1,
    };
    await writeLocalDb(db);
    return db.config;
  });
}

export async function createSlide(
  input: CreateSlideInput
): Promise<CarouselSlideRecord> {
  if (getStorageMode() === 'postgres') {
    const prisma = getPrismaClient();
    let order = input.order;
    if (order === undefined) {
      const agg = await prisma.carouselSlide.aggregate({ _max: { order: true } });
      order = (agg._max.order ?? -1) + 1;
    }

    return prisma.carouselSlide.create({
      data: {
        imageUrl: input.imageUrl,
        title: input.title ?? null,
        subtitle: input.subtitle ?? null,
        order,
      },
    });
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    const nextOrder =
      input.order ??
      (db.slides.length > 0
        ? Math.max(...db.slides.map((s) => s.order)) + 1
        : 0);

    const created: CarouselSlideRecord = {
      id: `slide-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      imageUrl: input.imageUrl,
      title: input.title ?? null,
      subtitle: input.subtitle ?? null,
      order: nextOrder,
    };
    db.slides.push(created);
    await writeLocalDb(db);
    return created;
  });
}

export async function deleteSlide(id: string): Promise<boolean> {
  if (getStorageMode() === 'postgres') {
    const prisma = getPrismaClient();
    try {
      await prisma.carouselSlide.delete({ where: { id } });
      return true;
    } catch (err) {
      if (isPrismaErrorCode(err, 'P2025')) return false;
      throw err;
    }
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    const before = db.slides.length;
    db.slides = db.slides.filter((s) => s.id !== id);
    if (db.slides.length === before) return false;
    await writeLocalDb(db);
    return true;
  });
}

export async function createProduct(
  input: CreateProductInput
): Promise<ProductRecord> {
  if (getStorageMode() === 'postgres') {
    const prisma = getPrismaClient();
    return prisma.product.create({
      data: {
        name: input.name,
        price: input.price,
        compareAtPrice: input.compareAtPrice ?? null,
        artist: input.artist,
        category: input.category,
        imageUrl: input.imageUrl,
        galleryUrls: input.galleryUrls ?? [],
        sizes: input.sizes,
        observations: input.observations ?? null,
        inStock: input.inStock ?? true,
        isNew: input.isNew ?? true,
      },
    });
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    const created: ProductRecord = {
      id: `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: input.name,
      price: input.price,
      compareAtPrice: input.compareAtPrice ?? null,
      artist: input.artist,
      category: input.category,
      imageUrl: input.imageUrl,
      galleryUrls: [...(input.galleryUrls ?? [])],
      sizes: [...input.sizes],
      observations: input.observations ?? null,
      inStock: input.inStock ?? true,
      isNew: input.isNew ?? true,
    };
    db.products.unshift(created);
    await writeLocalDb(db);
    return created;
  });
}

export async function updateProduct(
  id: string,
  input: UpdateProductInput
): Promise<ProductRecord | null> {
  const dataToUpdate: UpdateProductInput = {};
  if (input.name !== undefined) dataToUpdate.name = input.name;
  if (input.price !== undefined) dataToUpdate.price = input.price;
  if (input.compareAtPrice !== undefined)
    dataToUpdate.compareAtPrice = input.compareAtPrice;
  if (input.artist !== undefined) dataToUpdate.artist = input.artist;
  if (input.category !== undefined) dataToUpdate.category = input.category;
  if (input.imageUrl !== undefined) dataToUpdate.imageUrl = input.imageUrl;
  if (input.galleryUrls !== undefined) dataToUpdate.galleryUrls = input.galleryUrls;
  if (input.sizes !== undefined) dataToUpdate.sizes = input.sizes;
  if (input.observations !== undefined) dataToUpdate.observations = input.observations;
  if (input.inStock !== undefined) dataToUpdate.inStock = input.inStock;
  if (input.isNew !== undefined) dataToUpdate.isNew = input.isNew;

  if (getStorageMode() === 'postgres') {
    const prisma = getPrismaClient();
    try {
      return await prisma.product.update({
        where: { id },
        data: dataToUpdate,
      });
    } catch (err) {
      if (isPrismaErrorCode(err, 'P2025')) return null;
      throw err;
    }
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    const index = db.products.findIndex((p) => p.id === id);
    if (index === -1) return null;

    const updated: ProductRecord = {
      ...db.products[index],
      ...dataToUpdate,
    };
    db.products[index] = updated;
    await writeLocalDb(db);
    return updated;
  });
}

export async function deleteProduct(id: string): Promise<boolean> {
  if (getStorageMode() === 'postgres') {
    const prisma = getPrismaClient();
    try {
      await prisma.product.delete({ where: { id } });
      return true;
    } catch (err) {
      if (isPrismaErrorCode(err, 'P2025')) return false;
      throw err;
    }
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    const before = db.products.length;
    db.products = db.products.filter((p) => p.id !== id);
    if (db.products.length === before) return false;
    await writeLocalDb(db);
    return true;
  });
}

export async function createInquiry(
  input: CreateInquiryInput
): Promise<InquiryRecord> {
  if (getStorageMode() === 'postgres') {
    const prisma = getPrismaClient();
    const row = await prisma.inquiry.create({
      data: {
        type: input.type,
        name: input.name,
        contact: input.contact ?? null,
        message: input.message,
      },
    });
    return mapInquiryRow(row);
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    const created: InquiryRecord = {
      id: `inq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: input.type,
      name: input.name,
      contact: input.contact ?? null,
      message: input.message,
      resolved: false,
      createdAt: new Date().toISOString(),
    };
    db.inquiries.unshift(created);
    await writeLocalDb(db);
    return created;
  });
}

export async function getInquiries(): Promise<InquiryRecord[]> {
  if (getStorageMode() === 'postgres') {
    const prisma = getPrismaClient();
    const rows = await prisma.inquiry.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(mapInquiryRow);
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    return [...db.inquiries].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  });
}

export async function updateInquiryStatus(
  id: string,
  resolved: boolean
): Promise<InquiryRecord | null> {
  if (getStorageMode() === 'postgres') {
    const prisma = getPrismaClient();
    try {
      const row = await prisma.inquiry.update({
        where: { id },
        data: { resolved },
      });
      return mapInquiryRow(row);
    } catch (err) {
      if (isPrismaErrorCode(err, 'P2025')) return null;
      throw err;
    }
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    const index = db.inquiries.findIndex((i) => i.id === id);
    if (index === -1) return null;
    const updated: InquiryRecord = {
      ...db.inquiries[index],
      resolved,
    };
    db.inquiries[index] = updated;
    await writeLocalDb(db);
    return updated;
  });
}

export async function deleteInquiry(id: string): Promise<boolean> {
  if (getStorageMode() === 'postgres') {
    const prisma = getPrismaClient();
    try {
      await prisma.inquiry.delete({ where: { id } });
      return true;
    } catch (err) {
      if (isPrismaErrorCode(err, 'P2025')) return false;
      throw err;
    }
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    const before = db.inquiries.length;
    db.inquiries = db.inquiries.filter((i) => i.id !== id);
    if (db.inquiries.length === before) return false;
    await writeLocalDb(db);
    return true;
  });
}

// --- Coupons ---

export async function validateActiveCoupon(
  code: string
): Promise<{ code: string; discountPercent: number } | null> {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return null;

  if (getStorageMode() === 'postgres') {
    const prisma = getPrismaClient();
    const found = await prisma.coupon.findFirst({
      where: { code: normalized, active: true },
      select: { code: true, discountPercent: true },
    });
    return found ?? null;
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    const found = db.coupons.find(
      (c) => c.code.toUpperCase() === normalized && c.active
    );
    return found
      ? { code: found.code, discountPercent: found.discountPercent }
      : null;
  });
}

export async function getCoupons(): Promise<CouponRecord[]> {
  if (getStorageMode() === 'postgres') {
    const prisma = getPrismaClient();
    const rows = await prisma.coupon.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(mapCouponRow);
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    return [...db.coupons].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  });
}

export async function createCoupon(
  input: CreateCouponInput
): Promise<CouponRecord> {
  const code = input.code.trim().toUpperCase();
  if (getStorageMode() === 'postgres') {
    const prisma = getPrismaClient();
    try {
      const row = await prisma.coupon.create({
        data: {
          code,
          discountPercent: input.discountPercent,
          active: input.active ?? true,
        },
      });
      return mapCouponRow(row);
    } catch (err) {
      if (isPrismaErrorCode(err, 'P2002')) {
        throw new ConflictError('Ya existe un cupón con ese código.');
      }
      throw err;
    }
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    if (db.coupons.some((c) => c.code.toUpperCase() === code)) {
      throw new ConflictError('Ya existe un cupón con ese código.');
    }
    const created: CouponRecord = {
      id: `cpn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      code,
      discountPercent: input.discountPercent,
      active: input.active ?? true,
      createdAt: new Date().toISOString(),
    };
    db.coupons.unshift(created);
    await writeLocalDb(db);
    return created;
  });
}

export async function updateCoupon(
  id: string,
  input: UpdateCouponInput
): Promise<CouponRecord | null> {
  const dataToUpdate: UpdateCouponInput = {};
  if (input.active !== undefined) dataToUpdate.active = input.active;
  if (input.discountPercent !== undefined)
    dataToUpdate.discountPercent = input.discountPercent;

  if (getStorageMode() === 'postgres') {
    const prisma = getPrismaClient();
    try {
      const row = await prisma.coupon.update({
        where: { id },
        data: dataToUpdate,
      });
      return mapCouponRow(row);
    } catch (err) {
      if (isPrismaErrorCode(err, 'P2025')) return null;
      throw err;
    }
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    const index = db.coupons.findIndex((c) => c.id === id);
    if (index === -1) return null;
    const updated: CouponRecord = {
      ...db.coupons[index],
      ...dataToUpdate,
    };
    db.coupons[index] = updated;
    await writeLocalDb(db);
    return updated;
  });
}

export async function deleteCoupon(id: string): Promise<boolean> {
  if (getStorageMode() === 'postgres') {
    const prisma = getPrismaClient();
    try {
      await prisma.coupon.delete({ where: { id } });
      return true;
    } catch (err) {
      if (isPrismaErrorCode(err, 'P2025')) return false;
      throw err;
    }
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    const before = db.coupons.length;
    db.coupons = db.coupons.filter((c) => c.id !== id);
    if (db.coupons.length === before) return false;
    await writeLocalDb(db);
    return true;
  });
}

// --- FAQs ---

export async function getFaqs(): Promise<FaqItemRecord[]> {
  if (getStorageMode() === 'postgres') {
    const prisma = getPrismaClient();
    return prisma.faqItem.findMany({
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
      select: { id: true, question: true, answer: true, order: true },
    });
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    return [...db.faqs].sort((a, b) => a.order - b.order);
  });
}

export async function createFaq(input: CreateFaqInput): Promise<FaqItemRecord> {
  if (getStorageMode() === 'postgres') {
    const prisma = getPrismaClient();
    const agg = await prisma.faqItem.aggregate({ _max: { order: true } });
    const nextOrder = (agg._max.order ?? -1) + 1;
    const row = await prisma.faqItem.create({
      data: {
        question: input.question,
        answer: input.answer,
        order: nextOrder,
      },
      select: { id: true, question: true, answer: true, order: true },
    });
    return row;
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    const nextOrder =
      db.faqs.length > 0 ? Math.max(...db.faqs.map((f) => f.order)) + 1 : 0;
    const created: FaqItemRecord = {
      id: `faq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      question: input.question,
      answer: input.answer,
      order: nextOrder,
    };
    db.faqs.push(created);
    await writeLocalDb(db);
    return created;
  });
}

export async function deleteFaq(id: string): Promise<boolean> {
  if (getStorageMode() === 'postgres') {
    const prisma = getPrismaClient();
    try {
      await prisma.faqItem.delete({ where: { id } });
      return true;
    } catch (err) {
      if (isPrismaErrorCode(err, 'P2025')) return false;
      throw err;
    }
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    const before = db.faqs.length;
    db.faqs = db.faqs.filter((f) => f.id !== id);
    if (db.faqs.length === before) return false;
    await writeLocalDb(db);
    return true;
  });
}

// --- Orders ---

export async function createOrder(
  input: CreateOrderInput
): Promise<OrderRecord> {
  if (getStorageMode() === 'postgres') {
    const prisma = getPrismaClient();
    const row = await prisma.order.create({
      data: {
        customerName: input.customerName,
        postalCode: input.postalCode ?? null,
        paymentMethod: input.paymentMethod,
        itemsJson: JSON.stringify(input.items),
        subtotal: input.subtotal,
        discountAmount: input.discountAmount,
        couponCode: input.couponCode ?? null,
        shippingCost: input.shippingCost ?? null,
        total: input.total,
        status: 'PENDIENTE',
      },
    });
    return mapOrderRow(row);
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    const created: OrderRecord = {
      id: `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      customerName: input.customerName,
      postalCode: input.postalCode ?? null,
      paymentMethod: input.paymentMethod,
      items: input.items.map((item) => ({ ...item })),
      subtotal: input.subtotal,
      discountAmount: input.discountAmount,
      couponCode: input.couponCode ?? null,
      shippingCost: input.shippingCost ?? null,
      total: input.total,
      status: 'PENDIENTE',
      createdAt: new Date().toISOString(),
    };
    db.orders.unshift(created);
    await writeLocalDb(db);
    return created;
  });
}

export async function getOrders(): Promise<OrderRecord[]> {
  if (getStorageMode() === 'postgres') {
    const prisma = getPrismaClient();
    const rows = await prisma.order.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(mapOrderRow);
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    return [...db.orders].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  });
}

export async function updateOrderStatus(
  id: string,
  status: OrderStatus
): Promise<OrderRecord | null> {
  if (getStorageMode() === 'postgres') {
    const prisma = getPrismaClient();
    try {
      const row = await prisma.order.update({
        where: { id },
        data: { status },
      });
      return mapOrderRow(row);
    } catch (err) {
      if (isPrismaErrorCode(err, 'P2025')) return null;
      throw err;
    }
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    const index = db.orders.findIndex((o) => o.id === id);
    if (index === -1) return null;
    const updated: OrderRecord = {
      ...db.orders[index],
      status,
    };
    db.orders[index] = updated;
    await writeLocalDb(db);
    return updated;
  });
}

export async function deleteOrder(id: string): Promise<boolean> {
  if (getStorageMode() === 'postgres') {
    const prisma = getPrismaClient();
    try {
      await prisma.order.delete({ where: { id } });
      return true;
    } catch (err) {
      if (isPrismaErrorCode(err, 'P2025')) return false;
      throw err;
    }
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    const before = db.orders.length;
    db.orders = db.orders.filter((o) => o.id !== id);
    if (db.orders.length === before) return false;
    await writeLocalDb(db);
    return true;
  });
}

// --- Custom Orders ---

export async function createCustomOrder(
  input: CreateCustomOrderInput
): Promise<CustomOrderRecord> {
  if (getStorageMode() === 'postgres') {
    const prisma = getPrismaClient();
    const row = await prisma.customOrder.create({
      data: {
        garmentType: input.garmentType,
        size: input.size,
        color: input.color ?? null,
        idea: input.idea,
        referenceImageUrl: input.referenceImageUrl ?? null,
        customerName: input.customerName,
        contact: input.contact ?? null,
        status: 'PENDIENTE',
      },
    });
    return mapCustomOrderRow(row);
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    const created: CustomOrderRecord = {
      id: `cust-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      garmentType: input.garmentType,
      size: input.size,
      color: input.color ?? null,
      idea: input.idea,
      referenceImageUrl: input.referenceImageUrl ?? null,
      customerName: input.customerName,
      contact: input.contact ?? null,
      status: 'PENDIENTE',
      createdAt: new Date().toISOString(),
    };
    db.customOrders.unshift(created);
    await writeLocalDb(db);
    return created;
  });
}

export async function getCustomOrders(): Promise<CustomOrderRecord[]> {
  if (getStorageMode() === 'postgres') {
    const prisma = getPrismaClient();
    const rows = await prisma.customOrder.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(mapCustomOrderRow);
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    return [...db.customOrders].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  });
}

export async function updateCustomOrderStatus(
  id: string,
  status: CustomOrderStatus
): Promise<CustomOrderRecord | null> {
  if (getStorageMode() === 'postgres') {
    const prisma = getPrismaClient();
    try {
      const row = await prisma.customOrder.update({
        where: { id },
        data: { status },
      });
      return mapCustomOrderRow(row);
    } catch (err) {
      if (isPrismaErrorCode(err, 'P2025')) return null;
      throw err;
    }
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    const index = db.customOrders.findIndex((o) => o.id === id);
    if (index === -1) return null;
    const updated: CustomOrderRecord = {
      ...db.customOrders[index],
      status,
    };
    db.customOrders[index] = updated;
    await writeLocalDb(db);
    return updated;
  });
}

export async function deleteCustomOrder(id: string): Promise<boolean> {
  if (getStorageMode() === 'postgres') {
    const prisma = getPrismaClient();
    try {
      await prisma.customOrder.delete({ where: { id } });
      return true;
    } catch (err) {
      if (isPrismaErrorCode(err, 'P2025')) return false;
      throw err;
    }
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    const before = db.customOrders.length;
    db.customOrders = db.customOrders.filter((o) => o.id !== id);
    if (db.customOrders.length === before) return false;
    await writeLocalDb(db);
    return true;
  });
}
