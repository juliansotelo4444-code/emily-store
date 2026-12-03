import { NextFunction, Request, Response, Router } from 'express';
import { DEFAULT_PRODUCT_IMAGE } from '../data/defaults.js';
import {
  createProduct,
  createSlide,
  deleteProduct,
  deleteSlide,
  getStorageMode,
  getStoreData,
  updateConfig,
  UpdateConfigInput,
  updateProduct,
  UpdateProductInput,
} from '../data/storeRepository.js';

const router = Router();

function getConfiguredAdminPin(): string {
  return process.env.ADMIN_PIN?.trim() || '';
}

const MAX_IMAGE_DATA_URL_LENGTH = 3_000_000;
const IMAGE_DATA_URL_REGEX =
  /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

function isValidImageSource(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (IMAGE_DATA_URL_REGEX.test(trimmed)) {
    return trimmed.length <= MAX_IMAGE_DATA_URL_LENGTH;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function parsePositiveNumber(value: unknown): number | null {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num <= 0) return null;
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

  const pin = req.header('x-admin-pin')?.trim();
  if (!pin || pin !== configuredPin) {
    res.status(401).json({ error: 'Contraseña de administrador inválida.' });
    return;
  }
  next();
}

router.get('/health', (_req, res) => {
  res.json({ ok: true, storageMode: getStorageMode() });
});

router.post('/admin/auth', (req, res) => {
  const configuredPin = getConfiguredAdminPin();
  if (!configuredPin) {
    res
      .status(503)
      .json({ error: 'Contraseña de administrador no configurada en el servidor.' });
    return;
  }

  const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
  if (!pin || pin !== configuredPin) {
    res.status(401).json({ error: 'Contraseña de administrador inválida.' });
    return;
  }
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

    const observations =
      typeof body.observations === 'string' && body.observations.trim()
        ? body.observations.trim()
        : null;

    const product = await createProduct({
      name,
      price,
      artist,
      category,
      imageUrl,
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
