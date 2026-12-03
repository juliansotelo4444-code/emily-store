import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';
import {
  CarouselSlideRecord,
  DEFAULT_CONFIG,
  DEFAULT_PRODUCTS,
  DEFAULT_SLIDES,
  ProductRecord,
  StoreConfigRecord,
} from './defaults.js';

export type StorageMode = 'postgres' | 'local-json';

export interface StoreDataPayload {
  config: StoreConfigRecord;
  slides: CarouselSlideRecord[];
  products: ProductRecord[];
  storageMode: StorageMode;
}

export interface UpdateConfigInput {
  noticeText?: string;
  noticeActive?: boolean;
  whatsappPhone?: string;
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
  artist: string;
  category: string;
  imageUrl: string;
  sizes: string[];
  observations?: string | null;
  inStock?: boolean;
  isNew?: boolean;
}

export interface UpdateProductInput {
  name?: string;
  price?: number;
  artist?: string;
  category?: string;
  imageUrl?: string;
  sizes?: string[];
  observations?: string | null;
  inStock?: boolean;
  isNew?: boolean;
}

interface LocalDatabaseSchema {
  config: StoreConfigRecord;
  slides: CarouselSlideRecord[];
  products: ProductRecord[];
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

function isPrismaNotFoundError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: string }).code === 'P2025'
  );
}

function createInitialLocalDb(): LocalDatabaseSchema {
  return {
    config: { ...DEFAULT_CONFIG },
    slides: DEFAULT_SLIDES.map((s) => ({ ...s })),
    products: DEFAULT_PRODUCTS.map((p) => ({ ...p, sizes: [...p.sizes] })),
  };
}

async function readLocalDb(): Promise<LocalDatabaseSchema> {
  try {
    const raw = await fs.readFile(LOCAL_DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LocalDatabaseSchema>;
    const defaults = createInitialLocalDb();
    return {
      config: { ...defaults.config, ...(parsed.config ?? {}), id: 1 },
      slides: Array.isArray(parsed.slides) ? parsed.slides : defaults.slides,
      products: Array.isArray(parsed.products) ? parsed.products : defaults.products,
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
    const [config, slides, products] = await Promise.all([
      prisma.storeConfig.upsert({
        where: { id: 1 },
        update: {},
        create: {
          id: 1,
          noticeText: DEFAULT_CONFIG.noticeText,
          noticeActive: DEFAULT_CONFIG.noticeActive,
          whatsappPhone: DEFAULT_CONFIG.whatsappPhone,
        },
      }),
      prisma.carouselSlide.findMany({ orderBy: { order: 'asc' } }),
      prisma.product.findMany({ orderBy: { createdAt: 'desc' } }),
    ]);

    return { config, slides, products, storageMode };
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    const slides = [...db.slides].sort((a, b) => a.order - b.order);
    return {
      config: db.config,
      slides,
      products: db.products,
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
      if (isPrismaNotFoundError(err)) return false;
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
        artist: input.artist,
        category: input.category,
        imageUrl: input.imageUrl,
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
      artist: input.artist,
      category: input.category,
      imageUrl: input.imageUrl,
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
  if (input.artist !== undefined) dataToUpdate.artist = input.artist;
  if (input.category !== undefined) dataToUpdate.category = input.category;
  if (input.imageUrl !== undefined) dataToUpdate.imageUrl = input.imageUrl;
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
      if (isPrismaNotFoundError(err)) return null;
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
      if (isPrismaNotFoundError(err)) return false;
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
