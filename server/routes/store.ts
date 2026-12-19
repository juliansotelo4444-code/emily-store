import crypto from 'node:crypto';
import { NextFunction, Request, Response, Router } from 'express';
import {
  CustomOrderStatus,
  DEFAULT_PRODUCT_IMAGE,
  OrderItemRecord,
  OrderStatus,
  VALID_THEMES,
} from '../data/defaults.js';
import {
  createCoupon,
  createCustomOrder,
  createFaq,
  createInquiry,
  createOrder,
  createProduct,
  createSlide,
  deleteCoupon,
  deleteCustomOrder,
  deleteFaq,
  deleteInquiry,
  deleteOrder,
  deleteProduct,
  deleteSlide,
  getCoupons,
  getCustomOrders,
  getFaqs,
  getInquiries,
  getOrders,
  getStorageMode,
  getStoreData,
  updateConfig,
  UpdateConfigInput,
  updateCoupon,
  UpdateCouponInput,
  updateCustomOrderStatus,
  updateInquiryStatus,
  updateOrderStatus,
  updateProduct,
  UpdateProductInput,
  validateActiveCoupon,
} from '../data/storeRepository.js';

const router = Router();

const MAX_IMAGE_DATA_URL_LENGTH = 3_000_000;
const IMAGE_DATA_URL_REGEX =
  /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i;
const VALID_ORDER_STATUSES: OrderStatus[] = [
  'PENDIENTE',
  'PAGADO',
  'ENVIADO',
  'CANCELADO',
];
const VALID_CUSTOM_ORDER_STATUSES: CustomOrderStatus[] = [
  'PENDIENTE',
  'EN_PROCESO',
  'COMPLETADO',
];

interface RateBucket {
  count: number;
  resetAt: number;
}

function createRateLimiter(maxAttempts: number, windowMs: number) {
  const buckets = new Map<string, RateBucket>();

  const getKey = (req: Request): string => {
    const forwarded = req.header('x-forwarded-for')?.split(',')[0]?.trim();
    return forwarded || req.ip || 'unknown';
  };

  const isBlocked = (req: Request): boolean => {
    const now = Date.now();
    if (buckets.size > 500) {
      for (const [k, entry] of buckets.entries()) {
        if (entry.resetAt <= now) buckets.delete(k);
      }
    }
    const entry = buckets.get(getKey(req));
    if (!entry) return false;
    if (entry.resetAt <= now) {
      buckets.delete(getKey(req));
      return false;
    }
    return entry.count >= maxAttempts;
  };

  const recordHit = (req: Request): void => {
    const now = Date.now();
    const key = getKey(req);
    const existing = buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
    } else {
      existing.count += 1;
    }
  };

  const reset = (req: Request): void => {
    buckets.delete(getKey(req));
  };

  return { isBlocked, recordHit, reset };
}

const authLimiter = createRateLimiter(10, 10 * 60 * 1000);
const inquiryLimiter = createRateLimiter(10, 10 * 60 * 1000);
const orderLimiter = createRateLimiter(15, 10 * 60 * 1000);
const customOrderLimiter = createRateLimiter(10, 10 * 60 * 1000);

function getConfiguredAdminPin(): string {
  return process.env.ADMIN_PIN?.trim() || '';
}

function verifySecretTimingSafe(provided: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(provided).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

const SPOTIFY_URL_PATH_REGEX =
  /^\/(?:intl-[a-z-]+\/)?(?:embed\/)?(track|playlist|album|artist)\/([A-Za-z0-9]+)(?:\/.*)?$/i;

function isValidSpotifyUrl(value: unknown): value is string {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const parsed = new URL(value.trim());
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname === 'open.spotify.com' &&
      SPOTIFY_URL_PATH_REGEX.test(parsed.pathname)
    );
  } catch {
    return false;
  }
}

function isValidHttpUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isValidImageSource(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (IMAGE_DATA_URL_REGEX.test(trimmed)) {
    return trimmed.length <= MAX_IMAGE_DATA_URL_LENGTH;
  }
  return isValidHttpUrl(trimmed);
}

function parsePositiveNumber(value: unknown): number | null {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num <= 0) return null;
  return num;
}

function parseNonNegativeNumber(value: unknown): number | null {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num < 0) return null;
  return num;
}

function parseSizes(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const cleaned = value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim().toUpperCase())
    .filter(Boolean);
  return cleaned.length > 0 ? cleaned : null;
}

function parseCategories(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const normalized = value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim().toUpperCase())
    .filter((item) => item.length > 0 && item.length <= 40);
  const unique = Array.from(new Set(normalized));
  if (unique.length === 0 || unique.length > 30) return null;
  return unique;
}

function parseGalleryUrls(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  if (value.length > 5) return null;
  const cleaned: string[] = [];
  for (const item of value) {
    if (!isValidImageSource(item)) return null;
    cleaned.push(item.trim());
  }
  return Array.from(new Set(cleaned));
}

function getParamId(req: Request): string {
  const raw = req.params.id;
  return Array.isArray(raw) ? raw[0] ?? '' : raw ?? '';
}

function requireAdminPin(req: Request, res: Response, next: NextFunction): void {
  const configuredPin = getConfiguredAdminPin();
  if (!configuredPin) {
    res
      .status(503)
      .json({ error: 'Contraseña de administrador no configurada en el servidor.' });
    return;
  }

  const pin = req.header('x-admin-pin')?.trim() || '';
  if (!pin || !verifySecretTimingSafe(pin, configuredPin)) {
    res.status(401).json({ error: 'Contraseña de administrador inválida.' });
    return;
  }
  next();
}

router.get('/health', (_req, res) => {
  res.json({ ok: true, storageMode: getStorageMode() });
});

router.post('/admin/auth', (req, res) => {
  if (authLimiter.isBlocked(req)) {
    res.status(429).json({
      error: 'Demasiados intentos fallidos. Esperá unos minutos antes de reintentar.',
    });
    return;
  }

  const configuredPin = getConfiguredAdminPin();
  if (!configuredPin) {
    res
      .status(503)
      .json({ error: 'Contraseña de administrador no configurada en el servidor.' });
    return;
  }

  const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
  if (!pin || !verifySecretTimingSafe(pin, configuredPin)) {
    authLimiter.recordHit(req);
    res.status(401).json({ error: 'Contraseña de administrador inválida.' });
    return;
  }

  authLimiter.reset(req);
  res.json({ ok: true });
});

router.get('/store', async (_req, res, next) => {
  try {
    const data = await getStoreData();
    res.json(data);
  } catch (err) {
    next(err);
  }
});

// --- Public Coupons Validation ---

router.post('/coupons/validate', async (req, res, next) => {
  try {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    if (!code) {
      res.status(400).json({ error: 'Ingresá un código de cupón.' });
      return;
    }
    const found = await validateActiveCoupon(code);
    if (!found) {
      res.status(404).json({ error: 'Cupón inválido o inactivo.' });
      return;
    }
    res.json(found);
  } catch (err) {
    next(err);
  }
});

// --- Public Orders ---

router.post('/orders', async (req, res, next) => {
  try {
    if (orderLimiter.isBlocked(req)) {
      res.status(429).json({
        error: 'Realizaste varios pedidos seguidos. Esperá unos minutos.',
      });
      return;
    }

    const body = req.body ?? {};
    const rawItems = Array.isArray(body.items) ? body.items : null;
    if (!rawItems || rawItems.length === 0 || rawItems.length > 50) {
      res.status(400).json({ error: 'El pedido debe contener al menos un producto.' });
      return;
    }

    const items: OrderItemRecord[] = [];
    for (const rawItem of rawItems) {
      const productId =
        typeof rawItem?.productId === 'string' ? rawItem.productId.trim() : '';
      const name = typeof rawItem?.name === 'string' ? rawItem.name.trim() : '';
      const size = typeof rawItem?.size === 'string' ? rawItem.size.trim() : '';
      const qtyNum = Number(rawItem?.quantity);
      const unitPrice = parsePositiveNumber(rawItem?.unitPrice);

      if (
        !productId ||
        !name ||
        !size ||
        !Number.isInteger(qtyNum) ||
        qtyNum <= 0 ||
        qtyNum > 100 ||
        unitPrice === null
      ) {
        res.status(400).json({ error: 'Datos de productos inválidos en el pedido.' });
        return;
      }

      items.push({
        productId,
        name,
        size,
        quantity: qtyNum,
        unitPrice,
      });
    }

    const customerNameRaw =
      typeof body.customerName === 'string' ? body.customerName.trim() : '';
    const customerName = customerNameRaw
      ? customerNameRaw.slice(0, 120)
      : 'A confirmar';

    const postalCodeRaw =
      typeof body.postalCode === 'string' ? body.postalCode.trim() : '';
    const postalCode = postalCodeRaw ? postalCodeRaw.slice(0, 20) : null;

    const paymentMethod =
      typeof body.paymentMethod === 'string' && body.paymentMethod.trim()
        ? body.paymentMethod.trim().slice(0, 100)
        : 'A coordinar';

    let shippingCost: number | null = null;
    if (body.shippingCost !== undefined && body.shippingCost !== null) {
      const parsedShipping = parseNonNegativeNumber(body.shippingCost);
      if (parsedShipping === null) {
        res.status(400).json({ error: 'Costo de envío inválido.' });
        return;
      }
      shippingCost = parsedShipping;
    }

    const subtotal = items.reduce(
      (acc, item) => acc + item.unitPrice * item.quantity,
      0
    );

    let couponCode: string | null = null;
    let discountAmount = 0;
    if (typeof body.couponCode === 'string' && body.couponCode.trim()) {
      const coupon = await validateActiveCoupon(body.couponCode.trim());
      if (coupon) {
        couponCode = coupon.code;
        discountAmount = Math.round(subtotal * (coupon.discountPercent / 100));
      }
    }

    const total = Math.max(0, subtotal - discountAmount) + (shippingCost ?? 0);

    orderLimiter.recordHit(req);
    const created = await createOrder({
      customerName,
      postalCode,
      paymentMethod,
      items,
      subtotal,
      discountAmount,
      couponCode,
      shippingCost,
      total,
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

// --- Public Custom Orders ---

router.post('/custom-orders', async (req, res, next) => {
  try {
    if (customOrderLimiter.isBlocked(req)) {
      res.status(429).json({
        error: 'Enviaste varias solicitudes seguidas. Esperá unos minutos.',
      });
      return;
    }

    const body = req.body ?? {};
    const garmentType =
      typeof body.garmentType === 'string' ? body.garmentType.trim() : '';
    const size = typeof body.size === 'string' ? body.size.trim() : '';
    const color = typeof body.color === 'string' ? body.color.trim() : '';
    const idea = typeof body.idea === 'string' ? body.idea.trim() : '';
    const customerName =
      typeof body.customerName === 'string' ? body.customerName.trim() : '';
    const contact = typeof body.contact === 'string' ? body.contact.trim() : '';

    if (!garmentType || garmentType.length > 60) {
      res.status(400).json({ error: 'Seleccioná el tipo de prenda.' });
      return;
    }
    if (!size || size.length > 20) {
      res.status(400).json({ error: 'Indicá el talle deseado.' });
      return;
    }
    if (color.length > 60) {
      res.status(400).json({ error: 'El color no puede superar los 60 caracteres.' });
      return;
    }
    if (idea.length < 3 || idea.length > 1500) {
      res.status(400).json({
        error: 'Describí tu diseño o idea (entre 3 y 1500 caracteres).',
      });
      return;
    }
    if (!customerName || customerName.length > 100) {
      res.status(400).json({ error: 'Ingresá tu nombre (máximo 100 caracteres).' });
      return;
    }
    if (contact.length > 120) {
      res.status(400).json({ error: 'El contacto no puede superar 120 caracteres.' });
      return;
    }

    let referenceImageUrl: string | null = null;
    if (
      typeof body.referenceImageUrl === 'string' &&
      body.referenceImageUrl.trim()
    ) {
      if (!isValidImageSource(body.referenceImageUrl)) {
        res.status(400).json({
          error:
            'La imagen de referencia debe ser una URL válida o una imagen (JPG, PNG, WEBP, GIF).',
        });
        return;
      }
      referenceImageUrl = body.referenceImageUrl.trim();
    }

    customOrderLimiter.recordHit(req);
    const created = await createCustomOrder({
      garmentType,
      size,
      color: color || null,
      idea,
      referenceImageUrl,
      customerName,
      contact: contact || null,
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

// --- Public Inquiries ---

router.post('/inquiries', async (req, res, next) => {
  try {
    if (inquiryLimiter.isBlocked(req)) {
      res.status(429).json({
        error: 'Enviaste varias consultas seguidas. Esperá unos minutos antes de enviar otra.',
      });
      return;
    }

    const body = req.body ?? {};
    const type = body.type === 'QUEJA' ? 'QUEJA' : body.type === 'PREGUNTA' ? 'PREGUNTA' : null;
    if (!type) {
      res.status(400).json({ error: 'El tipo debe ser PREGUNTA o QUEJA.' });
      return;
    }

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name || name.length > 100) {
      res.status(400).json({ error: 'Ingresá tu nombre (máximo 100 caracteres).' });
      return;
    }

    const contactRaw = typeof body.contact === 'string' ? body.contact.trim() : '';
    if (contactRaw.length > 120) {
      res.status(400).json({ error: 'El contacto no puede superar los 120 caracteres.' });
      return;
    }

    const message = typeof body.message === 'string' ? body.message.trim() : '';
    if (message.length < 3 || message.length > 1500) {
      res.status(400).json({
        error: 'El mensaje debe tener entre 3 y 1500 caracteres.',
      });
      return;
    }

    inquiryLimiter.recordHit(req);
    const created = await createInquiry({
      type,
      name,
      contact: contactRaw || null,
      message,
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

// --- Admin Inquiries ---

router.get('/admin/inquiries', requireAdminPin, async (_req, res, next) => {
  try {
    const list = await getInquiries();
    res.json(list);
  } catch (err) {
    next(err);
  }
});

router.put('/admin/inquiries/:id', requireAdminPin, async (req, res, next) => {
  try {
    if (typeof req.body?.resolved !== 'boolean') {
      res.status(400).json({ error: 'El estado resolved debe ser booleano.' });
      return;
    }
    const updated = await updateInquiryStatus(getParamId(req), req.body.resolved);
    if (!updated) {
      res.status(404).json({ error: 'Consulta no encontrada.' });
      return;
    }
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete('/admin/inquiries/:id', requireAdminPin, async (req, res, next) => {
  try {
    const deleted = await deleteInquiry(getParamId(req));
    if (!deleted) {
      res.status(404).json({ error: 'Consulta no encontrada.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// --- Admin Coupons ---

router.get('/admin/coupons', requireAdminPin, async (_req, res, next) => {
  try {
    const list = await getCoupons();
    res.json(list);
  } catch (err) {
    next(err);
  }
});

router.post('/admin/coupons', requireAdminPin, async (req, res, next) => {
  try {
    const body = req.body ?? {};
    const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
    if (!/^[A-Z0-9_-]{2,30}$/.test(code)) {
      res.status(400).json({
        error: 'El código debe tener entre 2 y 30 caracteres (letras, números, - o _).',
      });
      return;
    }
    const discountPercent = Number(body.discountPercent);
    if (
      !Number.isInteger(discountPercent) ||
      discountPercent < 1 ||
      discountPercent > 99
    ) {
      res
        .status(400)
        .json({ error: 'El descuento debe ser un porcentaje entero entre 1 y 99.' });
      return;
    }

    const created = await createCoupon({
      code,
      discountPercent,
      active: typeof body.active === 'boolean' ? body.active : true,
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.put('/admin/coupons/:id', requireAdminPin, async (req, res, next) => {
  try {
    const body = req.body ?? {};
    const payload: UpdateCouponInput = {};
    if (body.active !== undefined) {
      if (typeof body.active !== 'boolean') {
        res.status(400).json({ error: 'El estado active debe ser booleano.' });
        return;
      }
      payload.active = body.active;
    }
    if (body.discountPercent !== undefined) {
      const pct = Number(body.discountPercent);
      if (!Number.isInteger(pct) || pct < 1 || pct > 99) {
        res
          .status(400)
          .json({ error: 'El descuento debe ser un porcentaje entero entre 1 y 99.' });
        return;
      }
      payload.discountPercent = pct;
    }
    if (Object.keys(payload).length === 0) {
      res.status(400).json({ error: 'No se enviaron campos válidos.' });
      return;
    }

    const updated = await updateCoupon(getParamId(req), payload);
    if (!updated) {
      res.status(404).json({ error: 'Cupón no encontrado.' });
      return;
    }
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete('/admin/coupons/:id', requireAdminPin, async (req, res, next) => {
  try {
    const deleted = await deleteCoupon(getParamId(req));
    if (!deleted) {
      res.status(404).json({ error: 'Cupón no encontrado.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// --- Admin FAQs ---

router.get('/admin/faqs', requireAdminPin, async (_req, res, next) => {
  try {
    const list = await getFaqs();
    res.json(list);
  } catch (err) {
    next(err);
  }
});

router.post('/admin/faqs', requireAdminPin, async (req, res, next) => {
  try {
    const body = req.body ?? {};
    const question =
      typeof body.question === 'string' ? body.question.trim() : '';
    const answer = typeof body.answer === 'string' ? body.answer.trim() : '';
    if (question.length < 3 || question.length > 250) {
      res
        .status(400)
        .json({ error: 'La pregunta debe tener entre 3 y 250 caracteres.' });
      return;
    }
    if (answer.length < 3 || answer.length > 2000) {
      res
        .status(400)
        .json({ error: 'La respuesta debe tener entre 3 y 2000 caracteres.' });
      return;
    }
    const created = await createFaq({ question, answer });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.delete('/admin/faqs/:id', requireAdminPin, async (req, res, next) => {
  try {
    const deleted = await deleteFaq(getParamId(req));
    if (!deleted) {
      res.status(404).json({ error: 'Pregunta frecuente no encontrada.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// --- Admin Orders ---

router.get('/admin/orders', requireAdminPin, async (_req, res, next) => {
  try {
    const list = await getOrders();
    res.json(list);
  } catch (err) {
    next(err);
  }
});

router.put('/admin/orders/:id', requireAdminPin, async (req, res, next) => {
  try {
    const status = req.body?.status;
    if (!VALID_ORDER_STATUSES.includes(status)) {
      res.status(400).json({ error: 'Estado de pedido inválido.' });
      return;
    }
    const updated = await updateOrderStatus(getParamId(req), status);
    if (!updated) {
      res.status(404).json({ error: 'Pedido no encontrado.' });
      return;
    }
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete('/admin/orders/:id', requireAdminPin, async (req, res, next) => {
  try {
    const deleted = await deleteOrder(getParamId(req));
    if (!deleted) {
      res.status(404).json({ error: 'Pedido no encontrado.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// --- Admin Custom Orders ---

router.get('/admin/custom-orders', requireAdminPin, async (_req, res, next) => {
  try {
    const list = await getCustomOrders();
    res.json(list);
  } catch (err) {
    next(err);
  }
});

router.put('/admin/custom-orders/:id', requireAdminPin, async (req, res, next) => {
  try {
    const status = req.body?.status;
    if (!VALID_CUSTOM_ORDER_STATUSES.includes(status)) {
      res.status(400).json({ error: 'Estado de diseño personalizado inválido.' });
      return;
    }
    const updated = await updateCustomOrderStatus(getParamId(req), status);
    if (!updated) {
      res.status(404).json({ error: 'Solicitud no encontrada.' });
      return;
    }
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete('/admin/custom-orders/:id', requireAdminPin, async (req, res, next) => {
  try {
    const deleted = await deleteCustomOrder(getParamId(req));
    if (!deleted) {
      res.status(404).json({ error: 'Solicitud no encontrada.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// --- Admin Store Config ---

router.put('/admin/config', requireAdminPin, async (req, res, next) => {
  try {
    const body = req.body ?? {};
    const payload: UpdateConfigInput = {};

    if (body.noticeText !== undefined) {
      if (typeof body.noticeText !== 'string') {
        res.status(400).json({ error: 'El texto del aviso debe ser una cadena de texto.' });
        return;
      }
      payload.noticeText = body.noticeText.trim();
    }

    if (body.noticeActive !== undefined) {
      if (typeof body.noticeActive !== 'boolean') {
        res.status(400).json({ error: 'El estado del aviso debe ser booleano.' });
        return;
      }
      payload.noticeActive = body.noticeActive;
    }

    if (body.whatsappPhone !== undefined) {
      if (typeof body.whatsappPhone !== 'string') {
        res.status(400).json({ error: 'El número de WhatsApp debe ser texto.' });
        return;
      }
      const digits = body.whatsappPhone.replace(/\D/g, '');
      if (digits.length < 8) {
        res.status(400).json({ error: 'Ingresá un número de WhatsApp válido (al menos 8 dígitos).' });
        return;
      }
      payload.whatsappPhone = digits;
    }

    if (body.categories !== undefined) {
      const categories = parseCategories(body.categories);
      if (!categories) {
        res.status(400).json({
          error: 'Debés mantener al menos 1 categoría válida (máximo 30).',
        });
        return;
      }
      payload.categories = categories;
    }

    if (body.aboutTitle !== undefined) {
      if (typeof body.aboutTitle !== 'string') {
        res.status(400).json({ error: 'El título de Quiénes somos debe ser texto.' });
        return;
      }
      const trimmedTitle = body.aboutTitle.trim();
      if (!trimmedTitle || trimmedTitle.length > 120) {
        res.status(400).json({
          error: 'El título de Quiénes somos debe tener entre 1 y 120 caracteres.',
        });
        return;
      }
      payload.aboutTitle = trimmedTitle;
    }

    if (body.aboutText !== undefined) {
      if (typeof body.aboutText !== 'string') {
        res.status(400).json({ error: 'La descripción de Quiénes somos debe ser texto.' });
        return;
      }
      const trimmedAbout = body.aboutText.trim();
      if (!trimmedAbout || trimmedAbout.length > 3000) {
        res.status(400).json({
          error: 'La descripción de Quiénes somos debe tener entre 1 y 3000 caracteres.',
        });
        return;
      }
      payload.aboutText = trimmedAbout;
    }

    if (body.aboutImageUrl !== undefined) {
      if (
        body.aboutImageUrl === null ||
        (typeof body.aboutImageUrl === 'string' && !body.aboutImageUrl.trim())
      ) {
        payload.aboutImageUrl = null;
      } else if (isValidImageSource(body.aboutImageUrl)) {
        payload.aboutImageUrl = body.aboutImageUrl.trim();
      } else {
        res.status(400).json({
          error:
            'La foto de Quiénes somos debe ser una URL válida o una imagen subida.',
        });
        return;
      }
    }

    if (body.theme !== undefined) {
      if (
        typeof body.theme !== 'string' ||
        !(VALID_THEMES as readonly string[]).includes(body.theme.trim())
      ) {
        res.status(400).json({ error: 'Estilo de página inválido.' });
        return;
      }
      payload.theme = body.theme.trim();
    }

    if (body.instagramUrl !== undefined) {
      if (body.instagramUrl === null || (typeof body.instagramUrl === 'string' && !body.instagramUrl.trim())) {
        payload.instagramUrl = null;
      } else if (isValidHttpUrl(body.instagramUrl)) {
        payload.instagramUrl = body.instagramUrl.trim();
      } else {
        res.status(400).json({ error: 'La URL de Instagram debe comenzar con http:// o https://.' });
        return;
      }
    }

    if (body.tiktokUrl !== undefined) {
      if (body.tiktokUrl === null || (typeof body.tiktokUrl === 'string' && !body.tiktokUrl.trim())) {
        payload.tiktokUrl = null;
      } else if (isValidHttpUrl(body.tiktokUrl)) {
        payload.tiktokUrl = body.tiktokUrl.trim();
      } else {
        res.status(400).json({ error: 'La URL de TikTok debe comenzar con http:// o https://.' });
        return;
      }
    }

    if (body.spotifyUrl !== undefined) {
      if (body.spotifyUrl === null || (typeof body.spotifyUrl === 'string' && !body.spotifyUrl.trim())) {
        payload.spotifyUrl = null;
      } else if (isValidSpotifyUrl(body.spotifyUrl)) {
        payload.spotifyUrl = body.spotifyUrl.trim();
      } else {
        res.status(400).json({
          error:
            'Ingresá un link válido de Spotify (canción, playlist, álbum o artista de open.spotify.com).',
        });
        return;
      }
    }

    if (body.sizeGuide !== undefined) {
      if (body.sizeGuide === null || (typeof body.sizeGuide === 'string' && !body.sizeGuide.trim())) {
        payload.sizeGuide = null;
      } else if (typeof body.sizeGuide === 'string') {
        const trimmedGuide = body.sizeGuide.trim();
        if (trimmedGuide.length > 4000) {
          res.status(400).json({ error: 'La guía de talles no puede superar los 4000 caracteres.' });
          return;
        }
        payload.sizeGuide = trimmedGuide;
      } else {
        res.status(400).json({ error: 'La guía de talles debe ser texto.' });
        return;
      }
    }

    if (body.shippingLocalPrice !== undefined) {
      const parsed = parseNonNegativeNumber(body.shippingLocalPrice);
      if (parsed === null || parsed > 10_000_000) {
        res.status(400).json({
          error: 'El precio de envío local debe ser un número válido (>= 0).',
        });
        return;
      }
      payload.shippingLocalPrice = parsed;
    }

    if (body.shippingNationalPrice !== undefined) {
      const parsed = parseNonNegativeNumber(body.shippingNationalPrice);
      if (parsed === null || parsed > 10_000_000) {
        res.status(400).json({
          error:
            'El precio de envío nacional debe ser un número válido (>= 0).',
        });
        return;
      }
      payload.shippingNationalPrice = parsed;
    }

    if (body.freeShippingThreshold !== undefined) {
      const parsed = parseNonNegativeNumber(body.freeShippingThreshold);
      if (parsed === null || parsed > 10_000_000) {
        res.status(400).json({
          error: 'El mínimo para envío gratis debe ser un número válido (>= 0).',
        });
        return;
      }
      payload.freeShippingThreshold = parsed;
    }

    if (Object.keys(payload).length === 0) {
      res.status(400).json({ error: 'No se enviaron campos válidos para actualizar.' });
      return;
    }

    const updated = await updateConfig(payload);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// --- Admin Slides ---

router.post('/admin/slides', requireAdminPin, async (req, res, next) => {
  try {
    const body = req.body ?? {};
    if (!isValidImageSource(body.imageUrl)) {
      res.status(400).json({
        error: 'Ingresá una URL válida (http/https) o subí una imagen (JPG, PNG, WEBP, GIF).',
      });
      return;
    }

    const title =
      typeof body.title === 'string' && body.title.trim() ? body.title.trim() : null;
    const subtitle =
      typeof body.subtitle === 'string' && body.subtitle.trim() ? body.subtitle.trim() : null;

    const slide = await createSlide({
      imageUrl: body.imageUrl.trim(),
      title,
      subtitle,
    });
    res.status(201).json(slide);
  } catch (err) {
    next(err);
  }
});

router.delete('/admin/slides/:id', requireAdminPin, async (req, res, next) => {
  try {
    const id = getParamId(req);
    const deleted = await deleteSlide(id);
    if (!deleted) {
      res.status(404).json({ error: 'Slide no encontrado.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// --- Admin Products ---

router.post('/admin/products', requireAdminPin, async (req, res, next) => {
  try {
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const artist = typeof body.artist === 'string' ? body.artist.trim() : '';
    const category = typeof body.category === 'string' ? body.category.trim() : '';
    const price = parsePositiveNumber(body.price);
    const sizes = parseSizes(body.sizes);

    if (!name) {
      res.status(400).json({ error: 'El nombre del producto es obligatorio.' });
      return;
    }
    if (price === null) {
      res.status(400).json({ error: 'El precio debe ser un número mayor a 0.' });
      return;
    }
    if (!artist || !category) {
      res.status(400).json({ error: 'Artista y categoría son obligatorios.' });
      return;
    }
    if (!sizes) {
      res.status(400).json({ error: 'Debés indicar al menos un talle válido.' });
      return;
    }

    let compareAtPrice: number | null = null;
    if (body.compareAtPrice !== undefined && body.compareAtPrice !== null && body.compareAtPrice !== '') {
      const parsedCompare = parsePositiveNumber(body.compareAtPrice);
      if (parsedCompare === null) {
        res.status(400).json({ error: 'El precio anterior debe ser un número mayor a 0.' });
        return;
      }
      compareAtPrice = parsedCompare;
    }

    let imageUrl = DEFAULT_PRODUCT_IMAGE;
    if (typeof body.imageUrl === 'string' && body.imageUrl.trim()) {
      if (!isValidImageSource(body.imageUrl)) {
        res.status(400).json({
          error: 'Ingresá una URL válida (http/https) o subí una imagen (JPG, PNG, WEBP, GIF).',
        });
        return;
      }
      imageUrl = body.imageUrl.trim();
    }

    let galleryUrls: string[] = [];
    if (body.galleryUrls !== undefined) {
      const parsedGallery = parseGalleryUrls(body.galleryUrls);
      if (!parsedGallery) {
        res.status(400).json({
          error: 'Las fotos adicionales de galería no son válidas (máximo 5).',
        });
        return;
      }
      galleryUrls = parsedGallery;
    }

    const observations =
      typeof body.observations === 'string' && body.observations.trim()
        ? body.observations.trim()
        : null;

    const product = await createProduct({
      name,
      price,
      compareAtPrice,
      artist,
      category,
      imageUrl,
      galleryUrls,
      sizes,
      observations,
      inStock: typeof body.inStock === 'boolean' ? body.inStock : true,
      isNew: typeof body.isNew === 'boolean' ? body.isNew : true,
    });
    res.status(201).json(product);
  } catch (err) {
    next(err);
  }
});

router.put('/admin/products/:id', requireAdminPin, async (req, res, next) => {
  try {
    const body = req.body ?? {};
    const payload: UpdateProductInput = {};

    if (body.name !== undefined) {
      if (typeof body.name !== 'string' || !body.name.trim()) {
        res.status(400).json({ error: 'El nombre del producto no puede estar vacío.' });
        return;
      }
      payload.name = body.name.trim();
    }

    if (body.price !== undefined) {
      const price = parsePositiveNumber(body.price);
      if (price === null) {
        res.status(400).json({ error: 'El precio debe ser un número mayor a 0.' });
        return;
      }
      payload.price = price;
    }

    if (body.compareAtPrice !== undefined) {
      if (body.compareAtPrice === null || body.compareAtPrice === '') {
        payload.compareAtPrice = null;
      } else {
        const parsedCompare = parsePositiveNumber(body.compareAtPrice);
        if (parsedCompare === null) {
          res.status(400).json({ error: 'El precio anterior debe ser un número mayor a 0.' });
          return;
        }
        payload.compareAtPrice = parsedCompare;
      }
    }

    if (body.artist !== undefined) {
      if (typeof body.artist !== 'string' || !body.artist.trim()) {
        res.status(400).json({ error: 'El artista no puede estar vacío.' });
        return;
      }
      payload.artist = body.artist.trim();
    }

    if (body.category !== undefined) {
      if (typeof body.category !== 'string' || !body.category.trim()) {
        res.status(400).json({ error: 'La categoría no puede estar vacía.' });
        return;
      }
      payload.category = body.category.trim();
    }

    if (body.sizes !== undefined) {
      const sizes = parseSizes(body.sizes);
      if (!sizes) {
        res.status(400).json({ error: 'Debés indicar al menos un talle válido.' });
        return;
      }
      payload.sizes = sizes;
    }

    if (body.imageUrl !== undefined) {
      if (typeof body.imageUrl === 'string' && body.imageUrl.trim()) {
        if (!isValidImageSource(body.imageUrl)) {
          res.status(400).json({
            error: 'Ingresá una URL válida (http/https) o subí una imagen (JPG, PNG, WEBP, GIF).',
          });
          return;
        }
        payload.imageUrl = body.imageUrl.trim();
      }
    }

    if (body.galleryUrls !== undefined) {
      const parsedGallery = parseGalleryUrls(body.galleryUrls);
      if (!parsedGallery) {
        res.status(400).json({
          error: 'Las fotos adicionales de galería no son válidas (máximo 5).',
        });
        return;
      }
      payload.galleryUrls = parsedGallery;
    }

    if (body.observations !== undefined) {
      if (body.observations !== null && typeof body.observations !== 'string') {
        res.status(400).json({ error: 'Las observaciones deben ser texto.' });
        return;
      }
      payload.observations =
        typeof body.observations === 'string' && body.observations.trim()
          ? body.observations.trim()
          : null;
    }

    if (body.inStock !== undefined) {
      if (typeof body.inStock !== 'boolean') {
        res.status(400).json({ error: 'inStock debe ser booleano.' });
        return;
      }
      payload.inStock = body.inStock;
    }

    if (body.isNew !== undefined) {
      if (typeof body.isNew !== 'boolean') {
        res.status(400).json({ error: 'isNew debe ser booleano.' });
        return;
      }
      payload.isNew = body.isNew;
    }

    if (Object.keys(payload).length === 0) {
      res.status(400).json({ error: 'No se enviaron campos válidos para actualizar.' });
      return;
    }

    const id = getParamId(req);
    const updated = await updateProduct(id, payload);
    if (!updated) {
      res.status(404).json({ error: 'Producto no encontrado.' });
      return;
    }
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete('/admin/products/:id', requireAdminPin, async (req, res, next) => {
  try {
    const id = getParamId(req);
    const deleted = await deleteProduct(id);
    if (!deleted) {
      res.status(404).json({ error: 'Producto no encontrado.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
