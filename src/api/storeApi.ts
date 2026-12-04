import {
  CarouselSlide,
  Coupon,
  CustomOrder,
  CustomOrderStatus,
  FaqItem,
  Inquiry,
  InquiryType,
  Order,
  OrderItem,
  OrderStatus,
  Product,
  StoreConfig,
  StoreDataResponse,
  ValidatedCoupon,
} from '../types/store';

const REQUEST_TIMEOUT_MS = 15_000;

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

  const controller = new AbortController();
  const timeoutId = window.setTimeout(
    () => controller.abort(),
    REQUEST_TIMEOUT_MS
  );

  let res: Response;
  try {
    res = await fetch(url, {
      ...options,
      headers,
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError(
        'La conexión tardó demasiado. Intentá nuevamente.',
        408
      );
    }
    throw err;
  } finally {
    window.clearTimeout(timeoutId);
  }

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
  compareAtPrice?: number | null;
  artist: string;
  category: string;
  imageUrl?: string;
  galleryUrls?: string[];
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

export function submitInquiry(data: {
  type: InquiryType;
  name: string;
  contact?: string;
  message: string;
}): Promise<Inquiry> {
  return requestJson<Inquiry>('/api/inquiries', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function fetchInquiries(pin: string): Promise<Inquiry[]> {
  return requestJson<Inquiry[]>('/api/admin/inquiries', {}, pin);
}

export function updateInquiryStatus(
  pin: string,
  id: string,
  resolved: boolean
): Promise<Inquiry> {
  return requestJson<Inquiry>(
    `/api/admin/inquiries/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      body: JSON.stringify({ resolved }),
    },
    pin
  );
}

export function deleteInquiry(pin: string, id: string): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>(
    `/api/admin/inquiries/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
    },
    pin
  );
}

// --- Coupons ---

export function validateCoupon(code: string): Promise<ValidatedCoupon> {
  return requestJson<ValidatedCoupon>('/api/coupons/validate', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
}

export function fetchCoupons(pin: string): Promise<Coupon[]> {
  return requestJson<Coupon[]>('/api/admin/coupons', {}, pin);
}

export function createCoupon(
  pin: string,
  data: { code: string; discountPercent: number; active?: boolean }
): Promise<Coupon> {
  return requestJson<Coupon>(
    '/api/admin/coupons',
    {
      method: 'POST',
      body: JSON.stringify(data),
    },
    pin
  );
}

export function updateCoupon(
  pin: string,
  id: string,
  data: { active?: boolean; discountPercent?: number }
): Promise<Coupon> {
  return requestJson<Coupon>(
    `/api/admin/coupons/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      body: JSON.stringify(data),
    },
    pin
  );
}

export function deleteCoupon(pin: string, id: string): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>(
    `/api/admin/coupons/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
    },
    pin
  );
}

// --- FAQs ---

export function fetchFaqs(pin: string): Promise<FaqItem[]> {
  return requestJson<FaqItem[]>('/api/admin/faqs', {}, pin);
}

export function createFaq(
  pin: string,
  data: { question: string; answer: string }
): Promise<FaqItem> {
  return requestJson<FaqItem>(
    '/api/admin/faqs',
    {
      method: 'POST',
      body: JSON.stringify(data),
    },
    pin
  );
}

export function deleteFaq(pin: string, id: string): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>(
    `/api/admin/faqs/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
    },
    pin
  );
}

// --- Orders ---

export function createOrder(data: {
  customerName: string;
  postalCode?: string;
  paymentMethod: string;
  items: OrderItem[];
  couponCode?: string;
  shippingCost?: number | null;
}): Promise<Order> {
  return requestJson<Order>('/api/orders', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function fetchOrders(pin: string): Promise<Order[]> {
  return requestJson<Order[]>('/api/admin/orders', {}, pin);
}

export function updateOrderStatus(
  pin: string,
  id: string,
  status: OrderStatus
): Promise<Order> {
  return requestJson<Order>(
    `/api/admin/orders/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      body: JSON.stringify({ status }),
    },
    pin
  );
}

export function deleteOrder(pin: string, id: string): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>(
    `/api/admin/orders/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
    },
    pin
  );
}

// --- Custom Orders ---

export function submitCustomOrder(data: {
  garmentType: string;
  size: string;
  color?: string;
  idea: string;
  referenceImageUrl?: string;
  customerName: string;
  contact?: string;
}): Promise<CustomOrder> {
  return requestJson<CustomOrder>('/api/custom-orders', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function fetchCustomOrders(pin: string): Promise<CustomOrder[]> {
  return requestJson<CustomOrder[]>('/api/admin/custom-orders', {}, pin);
}

export function updateCustomOrderStatus(
  pin: string,
  id: string,
  status: CustomOrderStatus
): Promise<CustomOrder> {
  return requestJson<CustomOrder>(
    `/api/admin/custom-orders/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      body: JSON.stringify({ status }),
    },
    pin
  );
}

export function deleteCustomOrder(
  pin: string,
  id: string
): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>(
    `/api/admin/custom-orders/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
    },
    pin
  );
}
