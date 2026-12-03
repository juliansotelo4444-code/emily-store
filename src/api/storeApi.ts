import { CarouselSlide, Product, StoreConfig, StoreDataResponse } from '../types/store';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function requestJson<T>(
  url: string,
  options: RequestInit = {},
  adminPin?: string
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (adminPin) {
    headers.set('x-admin-pin', adminPin);
  }

  const res = await fetch(url, { ...options, headers });
  const text = await res.text();
  let data: unknown = null;

  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    const errorMessage =
      typeof data === 'object' &&
      data !== null &&
      'error' in data &&
      typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Error ${res.status} al comunicarse con el servidor`;
    throw new ApiError(errorMessage, res.status);
  }

  return data as T;
}

export function fetchStore(): Promise<StoreDataResponse> {
  return requestJson<StoreDataResponse>('/api/store');
}

export function verifyAdminPin(pin: string): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>('/api/admin/auth', {
    method: 'POST',
    body: JSON.stringify({ pin }),
  });
}

export function updateStoreConfig(
  pin: string,
  data: Partial<StoreConfig>
): Promise<StoreConfig> {
  return requestJson<StoreConfig>(
    '/api/admin/config',
    {
      method: 'PUT',
      body: JSON.stringify(data),
    },
    pin
  );
}

export function createSlide(
  pin: string,
  data: { imageUrl: string; title?: string; subtitle?: string }
): Promise<CarouselSlide> {
  return requestJson<CarouselSlide>(
    '/api/admin/slides',
    {
      method: 'POST',
      body: JSON.stringify(data),
    },
    pin
  );
}

export function deleteSlide(pin: string, id: string): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>(
    `/api/admin/slides/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
    },
    pin
  );
}

export interface ProductPayload {
  name: string;
  price: number;
  artist: string;
  category: string;
  imageUrl?: string;
  sizes: string[];
  observations?: string;
  inStock?: boolean;
  isNew?: boolean;
}

export function createProduct(pin: string, data: ProductPayload): Promise<Product> {
  return requestJson<Product>(
    '/api/admin/products',
    {
      method: 'POST',
      body: JSON.stringify(data),
    },
    pin
  );
}

export function updateProduct(
  pin: string,
  id: string,
  data: Partial<ProductPayload>
): Promise<Product> {
  return requestJson<Product>(
    `/api/admin/products/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      body: JSON.stringify(data),
    },
    pin
  );
}

export function deleteProduct(pin: string, id: string): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>(
    `/api/admin/products/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
    },
    pin
  );
}
