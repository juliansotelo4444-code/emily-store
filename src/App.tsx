import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Banknote,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  ExternalLink,
  Eye,
  Landmark,
  LogOut,
  MessageCircle,
  RefreshCw,
  Search,
  Settings,
  ShoppingBag,
  Truck,
  Wallet,
} from 'lucide-react';
import {
  ApiError,
  createOrder,
  fetchStore,
  validateCoupon,
  verifyAdminPin,
} from './api/storeApi';
import { AdminLoginModal } from './components/AdminLoginModal';
import { AdminPanel } from './components/AdminPanel';
import { CartDrawer } from './components/CartDrawer';
import { ProductCard } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ScrollReveal } from './components/ScrollReveal';
import { SpotifyPlayer } from './components/SpotifyPlayer';
import {
  AboutSection,
  CustomOrderSection,
  FaqSection,
  InquirySection,
} from './components/StoreInfoSections';
import {
  CarouselSlide,
  CartItem,
  FaqItem,
  Product,
  StorageMode,
  StoreConfig,
  ValidatedCoupon,
} from './types/store';
import { handleImageError } from './utils/imageFallback';

const CART_STORAGE_KEY = 'emilyy_cart';
const ADMIN_PIN_STORAGE_KEY = 'emilyy_admin_pin';
const FREE_SHIPPING_THRESHOLD = 40000;

const DEFAULT_CATEGORIES = [
  'AIRBAG',
  'M. BECERRA',
  'PERSONALIZADO',
  'BUZOS',
  'ACCESORIOS',
];

const DEFAULT_INSTAGRAM_URL =
  'https://www.instagram.com/emilyystore_?fqnt=ZXhqMzdjamI1dDY5';

const DEFAULT_STORE_CONFIG: StoreConfig = {
  noticeText:
    'Envíos gratis superando los $40.000 — Entregas inmediatas en Merlo y envíos a todo el país',
  noticeActive: true,
  whatsappPhone: '5491100000000',
  categories: DEFAULT_CATEGORIES,
  aboutTitle: '¿Quiénes somos?',
  aboutText:
    'Somos EMILYY STORE, una tienda dedicada al merchandising de tus artistas favoritos y prendas personalizadas. Trabajamos con entregas inmediatas en Merlo y envíos a todo el país.',
  instagramUrl: DEFAULT_INSTAGRAM_URL,
  tiktokUrl: null,
  spotifyUrl: null,
  sizeGuide: null,
  shippingLocalPrice: 7000,
  shippingNationalPrice: 7000,
  freeShippingThreshold: 40000,
};

function loadInitialCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CartItem =>
        Boolean(
          item &&
            typeof item === 'object' &&
            item.product &&
            typeof item.product.id === 'string' &&
            typeof item.product.price === 'number' &&
            typeof item.selectedSize === 'string' &&
            typeof item.quantity === 'number' &&
            item.quantity > 0
        )
    );
  } catch {
    return [];
  }
}

function calculateShippingFee(
  cpInput: string,
  currentSubtotal: number,
  localPrice: number,
  nationalPrice: number,
  freeThreshold: number
): number | null {
  const trimmed = cpInput.trim();
  if (!trimmed) return null;
  if (freeThreshold > 0 && currentSubtotal >= freeThreshold) return 0;
  const cp = parseInt(trimmed, 10);
  if (!Number.isNaN(cp) && cp >= 1700 && cp <= 1799) return localPrice;
  return nationalPrice;
}

interface ToastState {
  id: number;
  type: 'success' | 'error';
  message: string;
}

export default function App() {
  const [config, setConfig] = useState<StoreConfig>(DEFAULT_STORE_CONFIG);
  const [slides, setSlides] = useState<CarouselSlide[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [hasActiveCoupons, setHasActiveCoupons] = useState<boolean>(false);
  const [storageMode, setStorageMode] = useState<StorageMode>('local-json');

  const [isLoadingStore, setIsLoadingStore] = useState<boolean>(true);
  const [storeLoadError, setStoreLoadError] = useState<string | null>(null);

  const [view, setView] = useState<'STORE' | 'ADMIN'>('STORE');
  const [activeFilter, setActiveFilter] = useState<string>('INICIO');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<'NEWEST' | 'PRICE_ASC' | 'PRICE_DESC'>(
    'NEWEST'
  );
  const [currentSlideIndex, setCurrentSlideIndex] = useState<number>(0);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const [cart, setCart] = useState<CartItem[]>(loadInitialCart);
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [postalCode, setPostalCode] = useState<string>('');
  const [calculatedPostalCode, setCalculatedPostalCode] = useState<string>('');
  const [appliedCoupon, setAppliedCoupon] = useState<ValidatedCoupon | null>(
    null
  );
  const [isValidatingCoupon, setIsValidatingCoupon] = useState<boolean>(false);
  const [customerName, setCustomerName] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<string>('Mercado Pago');

  const [adminPin, setAdminPin] = useState<string>(
    () => sessionStorage.getItem(ADMIN_PIN_STORAGE_KEY) || ''
  );
  const [isPinModalOpen, setIsPinModalOpen] = useState<boolean>(false);
  const [pinInput, setPinInput] = useState<string>('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [isVerifyingPin, setIsVerifyingPin] = useState<boolean>(false);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState<boolean>(false);

  const [toast, setToast] = useState<ToastState | null>(null);
  const [scrollProgress, setScrollProgress] = useState<number>(0);
  const heroTouchStartX = useRef<number | null>(null);

  const showToast = useCallback(
    (message: string, type: 'success' | 'error' = 'success') => {
      setToast({ id: Date.now(), type, message });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    document.documentElement.dataset.theme = config.theme || 'rose-y2k';
  }, [config.theme]);

  useEffect(() => {
    const updateScrollProgress = () => {
      const scrollableHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      if (scrollableHeight <= 0) {
        setScrollProgress(0);
        return;
      }
      const ratio = Math.min(
        100,
        Math.max(0, (window.scrollY / scrollableHeight) * 100)
      );
      setScrollProgress(ratio);
    };

    updateScrollProgress();
    window.addEventListener('scroll', updateScrollProgress, { passive: true });
    window.addEventListener('resize', updateScrollProgress, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateScrollProgress);
      window.removeEventListener('resize', updateScrollProgress);
    };
  }, [view, activeFilter, isLoadingStore]);

  const loadStore = useCallback(async () => {
    setIsLoadingStore(true);
    setStoreLoadError(null);
    try {
      const data = await fetchStore();
      setConfig({
        ...DEFAULT_STORE_CONFIG,
        ...data.config,
        categories:
          data.config.categories && data.config.categories.length > 0
            ? data.config.categories
            : DEFAULT_CATEGORIES,
        aboutTitle: data.config.aboutTitle || DEFAULT_STORE_CONFIG.aboutTitle,
        aboutText: data.config.aboutText || DEFAULT_STORE_CONFIG.aboutText,
      });
      setSlides(data.slides);
      setProducts(data.products);
      setFaqs(Array.isArray(data.faqs) ? data.faqs : []);
      setHasActiveCoupons(Boolean(data.hasActiveCoupons));
      setStorageMode(data.storageMode);

      setCart((prevCart) => {
        if (prevCart.length === 0) return prevCart;
        const productMap = new Map(data.products.map((p) => [p.id, p]));
        let changed = false;
        const nextCart: CartItem[] = [];

        for (const item of prevCart) {
          const fresh = productMap.get(item.product.id);
          if (!fresh || !fresh.inStock) {
            changed = true;
            continue;
          }
          const sizeValid =
            fresh.sizes.length === 0 ||
            fresh.sizes.includes(item.selectedSize) ||
            item.selectedSize.toUpperCase() === 'ÚNICO';
          if (!sizeValid) {
            changed = true;
            continue;
          }
          if (
            fresh.price !== item.product.price ||
            fresh.name !== item.product.name ||
            fresh.imageUrl !== item.product.imageUrl
          ) {
            changed = true;
            nextCart.push({ ...item, product: fresh });
          } else {
            nextCart.push(item);
          }
        }

        if (changed) {
          showToast('Actualizamos tu carrito según el stock y precios vigentes.');
        }
        return changed ? nextCart : prevCart;
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'No se pudo cargar la tienda.';
      setStoreLoadError(message);
    } finally {
      setIsLoadingStore(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadStore();
  }, [loadStore]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
    if (cart.length === 0 && appliedCoupon) {
      setAppliedCoupon(null);
    }
  }, [cart, appliedCoupon]);

  useEffect(() => {
    if (slides.length === 0) {
      setCurrentSlideIndex(0);
    } else if (currentSlideIndex >= slides.length) {
      setCurrentSlideIndex(0);
    }
  }, [slides.length, currentSlideIndex]);

  useEffect(() => {
    if (view !== 'STORE' || slides.length <= 1) return;
    const interval = window.setInterval(() => {
      setCurrentSlideIndex((prev) => (prev + 1) % slides.length);
    }, 6000);
    return () => window.clearInterval(interval);
  }, [view, slides.length]);

  useEffect(() => {
    const hasOverlay =
      isCartOpen ||
      isPinModalOpen ||
      isAdminModalOpen ||
      Boolean(selectedProduct);
    if (!hasOverlay) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [isCartOpen, isPinModalOpen, isAdminModalOpen, selectedProduct]);

  useEffect(() => {
    if (!isCartOpen && !isPinModalOpen && !selectedProduct) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isPinModalOpen) setIsPinModalOpen(false);
        else if (selectedProduct) setSelectedProduct(null);
        else if (isCartOpen) setIsCartOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCartOpen, isPinModalOpen, selectedProduct]);

  const categories = useMemo(
    () =>
      config.categories && config.categories.length > 0
        ? config.categories
        : DEFAULT_CATEGORIES,
    [config.categories]
  );

  const navTabs = useMemo(
    () => [
      'INICIO',
      'PRODUCTOS',
      ...categories,
      'PEDIR DISEÑO',
      'QUIÉNES SOMOS',
      'CONSULTAS',
    ],
    [categories]
  );

  useEffect(() => {
    if (!navTabs.includes(activeFilter)) {
      setActiveFilter('INICIO');
    }
  }, [navTabs, activeFilter]);

  const handleAdminApiError = useCallback(
    (err: unknown, fallbackMessage: string) => {
      if (err instanceof ApiError && err.status === 401) {
        sessionStorage.removeItem(ADMIN_PIN_STORAGE_KEY);
        setAdminPin('');
        setPinInput('');
        setPinError(
          'Tu sesión expiró o la contraseña no es válida. Ingresala nuevamente.'
        );
        setIsPinModalOpen(true);
        showToast('Contraseña de administrador requerida.', 'error');
        return;
      }
      const message = err instanceof Error ? err.message : fallbackMessage;
      showToast(message, 'error');
    },
    [showToast]
  );

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (view === 'STORE' && !p.inStock) return false;
      if (query) {
        const matchesSearch =
          p.name.toLowerCase().includes(query) ||
          p.artist.toLowerCase().includes(query) ||
          p.category.toLowerCase().includes(query) ||
          (p.observations?.toLowerCase().includes(query) ?? false);
        if (!matchesSearch) return false;
      }
      if (activeFilter === 'INICIO' || activeFilter === 'PRODUCTOS') return true;
      return (
        p.artist.toUpperCase() === activeFilter ||
        p.category.toUpperCase() === activeFilter
      );
    });

    if (sortBy === 'PRICE_ASC') {
      return [...list].sort((a, b) => a.price - b.price);
    }
    if (sortBy === 'PRICE_DESC') {
      return [...list].sort((a, b) => b.price - a.price);
    }
    return list;
  }, [products, activeFilter, searchQuery, sortBy, view]);

  const addToCart = useCallback(
    (product: Product, size = product.sizes[0] || 'Único') => {
      setCart((prev) => {
        const existing = prev.find(
          (item) => item.product.id === product.id && item.selectedSize === size
        );
        if (existing) {
          return prev.map((item) =>
            item.product.id === product.id && item.selectedSize === size
              ? { ...item, quantity: item.quantity + 1 }
              : item
          );
        }
        return [...prev, { product, selectedSize: size, quantity: 1 }];
      });
      setIsCartOpen(true);
    },
    []
  );

  const updateCartQty = useCallback(
    (productId: string, size: string, delta: number) => {
      setCart((prev) =>
        prev
          .map((item) =>
            item.product.id === productId && item.selectedSize === size
              ? { ...item, quantity: Math.max(0, item.quantity + delta) }
              : item
          )
          .filter((item) => item.quantity > 0)
      );
    },
    []
  );

  const subtotal = useMemo(
    () => cart.reduce((acc, item) => acc + item.product.price * item.quantity, 0),
    [cart]
  );

  const totalCartItems = useMemo(
    () => cart.reduce((acc, item) => acc + item.quantity, 0),
    [cart]
  );

  const discountAmount = useMemo(() => {
    if (!appliedCoupon || subtotal <= 0) return 0;
    return Math.round(subtotal * (appliedCoupon.discountPercent / 100));
  }, [appliedCoupon, subtotal]);

  const effectiveShippingLocalPrice = config.shippingLocalPrice ?? 7000;
  const effectiveShippingNationalPrice = config.shippingNationalPrice ?? 7000;
  const effectiveFreeShippingThreshold =
    config.freeShippingThreshold ?? FREE_SHIPPING_THRESHOLD;

  const shippingCost = useMemo(() => {
    if (cart.length === 0 || !calculatedPostalCode) return null;
    return calculateShippingFee(
      calculatedPostalCode,
      subtotal,
      effectiveShippingLocalPrice,
      effectiveShippingNationalPrice,
      effectiveFreeShippingThreshold
    );
  }, [
    cart.length,
    calculatedPostalCode,
    subtotal,
    effectiveShippingLocalPrice,
    effectiveShippingNationalPrice,
    effectiveFreeShippingThreshold,
  ]);

  const handlePostalCodeChange = (value: string) => {
    setPostalCode(value);
    if (!value.trim()) {
      setCalculatedPostalCode('');
    }
  };

  const handleCalculateShipping = () => {
    const trimmed = postalCode.trim();
    if (!trimmed) {
      setCalculatedPostalCode('');
      return;
    }
    setCalculatedPostalCode(trimmed);
  };

  const handleApplyCoupon = async (code: string) => {
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) return;
    setIsValidatingCoupon(true);
    try {
      const valid = await validateCoupon(cleaned);
      setAppliedCoupon(valid);
      showToast(`Cupón ${valid.code} (${valid.discountPercent}% OFF) aplicado.`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Cupón inválido o inactivo.',
        'error'
      );
    } finally {
      setIsValidatingCoupon(false);
    }
  };

  const handleCheckoutWhatsApp = () => {
    if (cart.length === 0) return;
    const rawPhone = (config.whatsappPhone || '5491100000000').replace(/\D/g, '');
    const phone = rawPhone || '5491100000000';

    const itemsText = cart
      .map(
        (i) =>
          `• ${i.quantity}x ${i.product.name} (Talle: ${i.selectedSize}) - $${(
            i.product.price * i.quantity
          ).toLocaleString('es-AR')}`
      )
      .join('\n');

    const total = Math.max(0, subtotal - discountAmount) + (shippingCost ?? 0);
    const shippingLabel =
      shippingCost === 0
        ? 'GRATIS'
        : shippingCost !== null
        ? `$${shippingCost.toLocaleString('es-AR')}`
        : 'A coordinar';

    // Save order in background without blocking WhatsApp redirect
    void createOrder({
      customerName: customerName.trim() || 'A confirmar',
      postalCode: calculatedPostalCode || postalCode.trim() || undefined,
      paymentMethod,
      items: cart.map((i) => ({
        productId: i.product.id,
        name: i.product.name,
        size: i.selectedSize,
        quantity: i.quantity,
        unitPrice: i.product.price,
      })),
      couponCode: appliedCoupon?.code,
      shippingCost,
    }).catch(() => undefined);

    const rawMessage = [
      '¡Hola Emilyy Store! Quiero realizar el siguiente pedido:',
      '',
      `*Cliente:* ${customerName.trim() || 'A confirmar'}`,
      '*Productos:*',
      itemsText,
      '',
      `*Subtotal:* $${subtotal.toLocaleString('es-AR')}`,
      discountAmount > 0 && appliedCoupon
        ? `*Descuento (${appliedCoupon.code}):* -$${discountAmount.toLocaleString('es-AR')}`
        : '',
      `*Envío (CP ${calculatedPostalCode || postalCode.trim() || 'A coordinar'}):* ${shippingLabel}`,
      `*Pago:* ${paymentMethod}`,
      `*TOTAL:* $${total.toLocaleString('es-AR')}`,
    ]
      .filter(Boolean)
      .join('\n');

    window.open(
      `https://wa.me/${phone}?text=${encodeURIComponent(rawMessage)}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  const handleOpenAdmin = () => {
    if (adminPin) {
      setView('ADMIN');
      return;
    }
    setPinInput('');
    setPinError(null);
    setIsPinModalOpen(true);
  };

  const handleVerifyPinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pinInput.trim();
    if (!cleaned) {
      setPinError('Ingresá la contraseña de administrador.');
      return;
    }
    setIsVerifyingPin(true);
    setPinError(null);
    try {
      await verifyAdminPin(cleaned);
      sessionStorage.setItem(ADMIN_PIN_STORAGE_KEY, cleaned);
      setAdminPin(cleaned);
      setIsPinModalOpen(false);
      setPinInput('');
      setView('ADMIN');
      showToast('Sesión admin iniciada.');
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'Contraseña inválida.');
    } finally {
      setIsVerifyingPin(false);
    }
  };

  const handleLogoutAdmin = () => {
    sessionStorage.removeItem(ADMIN_PIN_STORAGE_KEY);
    setAdminPin('');
    setView('STORE');
    showToast('Sesión admin cerrada.');
  };

  const handleProductDeleted = useCallback((productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  }, []);

  const prevSlide = () => {
    if (slides.length <= 1) return;
    setCurrentSlideIndex((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const nextSlide = () => {
    if (slides.length <= 1) return;
    setCurrentSlideIndex((prev) => (prev + 1) % slides.length);
  };

  const isSpecialTab =
    activeFilter === 'PEDIR DISEÑO' ||
    activeFilter === 'QUIÉNES SOMOS' ||
    activeFilter === 'CONSULTAS';

  const cleanWhatsappPhone = (config.whatsappPhone || '').replace(/\D/g, '');
  const showFloatingWhatsapp = view === 'STORE' && cleanWhatsappPhone.length >= 8;

  return (
    <div className="relative min-h-screen store-atmosphere text-th-ink font-sans selection:bg-th-accent selection:text-th-bg">
      <div
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        aria-hidden="true"
      >
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat scale-[1.03] blur-[3px] sm:blur-[4px] opacity-55 sm:opacity-60"
          style={{ backgroundImage: "url('/bg-poster.jpg')" }}
        />
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              'radial-gradient(ellipse 62% 85% at 50% 45%, rgb(var(--th-bg) / 0.68) 0%, rgb(var(--th-bg) / 0.34) 68%, rgb(var(--th-bg) / 0.18) 100%)',
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-th-bg/45 via-transparent to-th-bg/65" />
      </div>

      <div className="relative z-10">
        {toast && (
        <div
          className={`fixed ${
            showFloatingWhatsapp ? 'bottom-20' : 'bottom-4 sm:bottom-5'
          } left-4 right-4 sm:left-auto sm:right-5 sm:max-w-sm z-[60] flex items-center gap-2 px-4 py-3 rounded-xl border shadow-xl text-xs font-semibold backdrop-blur-md transition ${
            toast.type === 'error'
              ? 'bg-rose-950/90 border-rose-500/50 text-rose-100'
              : 'bg-th-card/95 border-th-accent/50 text-th-glow'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-th-accent shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {config.noticeActive && config.noticeText && (
        <div className="bg-gradient-to-r from-th-notice-from via-th-notice-via to-th-notice-from text-white text-xs sm:text-sm py-2 px-4 text-center font-medium tracking-wide shadow-[0_2px_18px_rgb(var(--th-accent)/0.22)] flex items-center justify-center gap-2">
          <span className="text-th-glow animate-twinkle" aria-hidden="true">✦</span>
          <span>{config.noticeText}</span>
          <span className="text-th-glow animate-twinkle" aria-hidden="true">✦</span>
        </div>
      )}

      <header className="sticky top-0 z-40 bg-th-bg/80 backdrop-blur-xl border-b border-th-accent/25 shadow-[0_6px_30px_rgba(0,0,0,0.45)]">
        <div className="max-w-5xl mx-auto px-4 py-2.5 sm:py-3 min-h-[88px] sm:min-h-[116px] flex items-center justify-between">
          <div className="flex items-center gap-3">
            {view === 'ADMIN' ? (
              <button
                onClick={() => setView('STORE')}
                className="p-2 rounded-full hover:bg-th-accent/15 text-th-glow transition"
                title="Volver a la tienda"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            ) : (
              <div className="w-9" aria-hidden="true" />
            )}
          </div>

          <button
            onClick={() => {
              setView('STORE');
              setActiveFilter('INICIO');
            }}
            className="flex items-center justify-center group"
          >
            <img
              src="/logo.jpg?v=2"
              alt="EMILYY STORE"
              className="w-[216px] sm:w-[310px] md:w-[360px] h-[76px] sm:h-[108px] md:h-[124px] rounded-xl object-cover object-center border border-th-accent/40 shadow-[0_0_24px_rgb(var(--th-accent)/0.4)] animate-glow-pulse group-hover:scale-[1.02] transition"
            />
            <span className="sr-only">EMILYY STORE</span>
          </button>

          <div className="flex items-center gap-2 sm:gap-3">
            {view === 'STORE' ? (
              <button
                onClick={() => setIsCartOpen(true)}
                className="relative p-2 rounded-full hover:bg-th-accent/15 text-th-glow transition"
                aria-label="Abrir carrito"
              >
                <ShoppingBag className="w-5 h-5" />
                {totalCartItems > 0 && (
                  <span
                    key={totalCartItems}
                    className="absolute -top-0.5 -right-0.5 w-5 h-5 rounded-full bg-th-accent text-th-bg text-xs font-bold flex items-center justify-center shadow-[0_0_10px_rgb(var(--th-accent))] animate-badge-pop"
                  >
                    {totalCartItems}
                  </span>
                )}
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setView('STORE')}
                  className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full bg-th-accent/20 text-th-glow border border-th-accent/40 hover:bg-th-accent/30 transition"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Vista previa</span>
                </button>
                <button
                  onClick={handleLogoutAdmin}
                  className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full border border-rose-500/40 text-rose-300 hover:bg-rose-500/15 transition"
                  title="Cerrar sesión"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Cerrar sesión</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {view === 'STORE' && (
          <div className="relative max-w-5xl mx-auto border-t border-th-accent/10">
            <nav className="px-4 pr-10 sm:pr-4 flex items-center gap-2 overflow-x-auto no-scrollbar py-2.5 text-[11px] tracking-wider font-semibold">
              {navTabs.map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveFilter(tab)}
                  className={`whitespace-nowrap px-3.5 py-1.5 rounded-full border transition focus:outline-none focus-visible:ring-2 focus-visible:ring-th-accent/70 ${
                    activeFilter === tab
                      ? 'bg-th-accent/15 border-th-accent/50 text-th-glow shadow-[0_0_16px_rgb(var(--th-accent)/0.22)]'
                      : 'border-transparent text-th-muted hover:text-th-glow hover:bg-th-accent/5'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </nav>
            <div
              className="pointer-events-none absolute right-0 top-0 bottom-0 w-10 bg-gradient-to-l from-th-bg to-transparent sm:hidden"
              aria-hidden="true"
            />
          </div>
        )}

        <div
          className="w-full h-[2px] bg-transparent overflow-hidden"
          aria-hidden="true"
        >
          <div
            className="h-full scroll-progress-bar transition-[width] duration-75 ease-out"
            style={{ width: `${scrollProgress}%` }}
          />
        </div>
      </header>

      {storeLoadError && (
        <div className="max-w-5xl mx-auto px-4 mt-4">
          <div className="bg-rose-950/60 border border-rose-500/40 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-rose-200">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>No pudimos conectar con el servidor: {storeLoadError}</span>
            </div>
            <button
              onClick={() => void loadStore()}
              className="px-4 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-xs font-semibold text-rose-100 flex items-center gap-1.5 self-start sm:self-auto transition"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reintentar
            </button>
          </div>
        </div>
      )}

      {isLoadingStore ? (
        <main className="max-w-5xl mx-auto px-4 py-6 sm:py-8 space-y-6">
          <div className="rounded-3xl bg-th-card border border-th-accent/20 aspect-[4/3] sm:aspect-[21/9] animate-pulse" />
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="bg-th-card border border-th-accent/20 rounded-2xl p-3 space-y-3 animate-pulse"
              >
                <div className="aspect-square rounded-xl bg-th-chip" />
                <div className="h-4 bg-th-chip rounded w-3/4" />
                <div className="h-4 bg-th-chip rounded w-1/3" />
                <div className="h-8 bg-th-chip rounded-lg" />
              </div>
            ))}
          </div>
        </main>
      ) : (
        <>
          {view === 'STORE' && (
            <>
              <main className="max-w-5xl mx-auto px-4 pb-12">
                <div key={activeFilter} className="animate-tab-in">
                {activeFilter === 'PEDIR DISEÑO' && (
                  <CustomOrderSection
                    whatsappPhone={config.whatsappPhone}
                    onToast={showToast}
                  />
                )}

                {activeFilter === 'QUIÉNES SOMOS' && (
                  <AboutSection
                    title={config.aboutTitle || DEFAULT_STORE_CONFIG.aboutTitle!}
                    text={config.aboutText || DEFAULT_STORE_CONFIG.aboutText!}
                    imageUrl={config.aboutImageUrl}
                  />
                )}

                {activeFilter === 'CONSULTAS' && (
                  <>
                    <InquirySection onToast={showToast} />
                    <FaqSection faqs={faqs} />
                  </>
                )}

                {!isSpecialTab && (
                  <>
                    {slides.length > 0 && (
                      <section
                        onTouchStart={(e) => {
                          heroTouchStartX.current = e.touches[0]?.clientX ?? null;
                        }}
                        onTouchEnd={(e) => {
                          if (heroTouchStartX.current === null) return;
                          const endX = e.changedTouches[0]?.clientX;
                          if (typeof endX === 'number' && slides.length > 1) {
                            const deltaX = endX - heroTouchStartX.current;
                            if (deltaX > 40) prevSlide();
                            else if (deltaX < -40) nextSlide();
                          }
                          heroTouchStartX.current = null;
                        }}
                        className="relative mt-5 rounded-3xl overflow-hidden border border-th-accent/35 ring-1 ring-th-glow/20 shadow-[0_14px_45px_rgb(var(--th-accent)/0.2)] aspect-[4/3] sm:aspect-[21/9] animate-fade-up"
                      >
                        <img
                          key={slides[currentSlideIndex]?.id}
                          src={slides[currentSlideIndex]?.imageUrl}
                          alt={slides[currentSlideIndex]?.title || 'Banner Emilyy Store'}
                          decoding="async"
                          onError={handleImageError}
                          className="w-full h-full object-cover animate-hero-zoom"
                        />
                        {slides.length > 1 && (
                          <>
                            <button
                              onClick={prevSlide}
                              className="hidden sm:flex items-center justify-center absolute left-3 top-1/2 -translate-y-1/2 z-10 p-2.5 rounded-full bg-th-bg/60 backdrop-blur-md hover:bg-th-bg/90 text-th-glow border border-th-accent/35 transition"
                              aria-label="Banner anterior"
                            >
                              <ChevronLeft className="w-4 h-4" />
                            </button>
                            <button
                              onClick={nextSlide}
                              className="hidden sm:flex items-center justify-center absolute right-3 top-1/2 -translate-y-1/2 z-10 p-2.5 rounded-full bg-th-bg/60 backdrop-blur-md hover:bg-th-bg/90 text-th-glow border border-th-accent/35 transition"
                              aria-label="Siguiente banner"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          </>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-th-bg via-th-bg/55 to-th-bg/15 flex flex-col items-center justify-end pb-6 sm:pb-8 px-4 sm:px-14 text-center">
                          <div
                            key={slides[currentSlideIndex]?.id}
                            className="animate-fade-up flex flex-col items-center"
                          >
                            {slides[currentSlideIndex]?.subtitle && (
                              <span className="text-[10px] sm:text-xs uppercase tracking-[0.18em] sm:tracking-[0.28em] text-th-glow mb-1.5 font-semibold">
                                ✦ {slides[currentSlideIndex]?.subtitle} ✦
                              </span>
                            )}
                            {slides[currentSlideIndex]?.title && (
                              <h2 className="font-serif text-2xl sm:text-4xl font-bold tracking-tight chrome-text drop-shadow-[0_2px_18px_rgb(var(--th-accent)/0.55)]">
                                {slides[currentSlideIndex]?.title}
                              </h2>
                            )}
                            <button
                              onClick={() => setActiveFilter('PRODUCTOS')}
                              className="mt-4 px-7 py-2.5 rounded-full btn-shimmer text-th-bg text-xs font-extrabold tracking-widest uppercase shadow-[0_0_24px_rgb(var(--th-accent)/0.45)] transition hover:scale-105"
                            >
                              EXPLORAR
                            </button>
                          </div>

                          <div className="flex gap-2 mt-4">
                            {slides.map((s, idx) => (
                              <button
                                key={s.id}
                                onClick={() => setCurrentSlideIndex(idx)}
                                aria-label={`Ir al banner ${idx + 1}`}
                                className={`h-2 rounded-full transition-all ${
                                  idx === currentSlideIndex
                                    ? 'w-7 bg-th-glow shadow-[0_0_10px_rgb(var(--th-accent))]'
                                    : 'w-2 bg-white/30 hover:bg-white/50'
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                      </section>
                    )}

                    <ScrollReveal direction="scale">
                      <section className="my-6 grid md:grid-cols-2 gap-3.5">
                        <div className="glass-card border border-th-accent/25 rounded-2xl p-4 flex items-center gap-3.5 shadow-[0_8px_28px_rgba(0,0,0,0.28)]">
                          <div className="p-3 rounded-full bg-gradient-to-br from-th-accent/25 to-th-notice-via/20 border border-th-accent/35 text-th-glow shadow-[0_0_18px_rgb(var(--th-accent)/0.25)] shrink-0">
                            <Truck className="w-5 h-5" />
                          </div>
                          <div>
                            <h3 className="text-sm font-bold tracking-wider text-white flex items-center gap-1.5">
                              <span className="text-th-accent" aria-hidden="true">✦</span>
                              ENVIAMOS TU COMPRA
                            </h3>
                            <p className="text-xs text-th-muted">
                              Entregas inmediatas en Merlo y envíos a todo el país
                            </p>
                          </div>
                        </div>

                        <div className="glass-card border border-th-accent/25 rounded-2xl p-4 flex items-center gap-3.5 shadow-[0_8px_28px_rgba(0,0,0,0.28)]">
                          <div className="p-3 rounded-full bg-gradient-to-br from-th-accent/25 to-th-notice-via/20 border border-th-accent/35 text-th-glow shadow-[0_0_18px_rgb(var(--th-accent)/0.25)] shrink-0">
                            <CreditCard className="w-5 h-5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <h3 className="text-sm font-bold tracking-wider text-white flex items-center gap-1.5">
                              <span className="text-th-accent" aria-hidden="true">✦</span>
                              MEDIOS DE PAGO
                            </h3>
                            <div className="flex flex-wrap gap-1.5 mt-1.5">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-th-bg border border-th-accent/30 text-[11px] font-medium text-th-glow">
                                <Wallet className="w-3 h-3 text-th-accent" />
                                Mercado Pago
                              </span>
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-th-bg border border-th-accent/30 text-[11px] font-medium text-th-glow">
                                <Landmark className="w-3 h-3 text-th-accent" />
                                Transferencia
                              </span>
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-th-bg border border-th-accent/30 text-[11px] font-medium text-th-glow">
                                <CreditCard className="w-3 h-3 text-th-accent" />
                                Tarjetas
                              </span>
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-th-bg border border-th-accent/30 text-[11px] font-medium text-th-glow">
                                <Banknote className="w-3 h-3 text-th-accent" />
                                Efectivo (Merlo)
                              </span>
                            </div>
                          </div>
                        </div>
                      </section>
                    </ScrollReveal>

                    <ScrollReveal direction="left">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
                        <div className="flex items-center gap-3">
                          <span className="text-th-accent text-sm animate-twinkle" aria-hidden="true">✦</span>
                          <div className="h-[1px] w-8 bg-gradient-to-r from-th-accent to-transparent animate-draw-line" />
                          <h2 className="font-serif text-base sm:text-lg font-bold tracking-[0.18em] uppercase chrome-text">
                            {activeFilter === 'INICIO' ? 'DESTACADOS' : activeFilter}
                          </h2>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                          <div className="relative w-full sm:w-56">
                            <Search className="w-4 h-4 text-th-muted absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={searchQuery}
                              onChange={(e) => setSearchQuery(e.target.value)}
                              placeholder="Buscar prenda o artista..."
                              className="w-full bg-th-card border border-th-accent/25 rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder-th-muted/75 focus:outline-none focus:border-th-accent"
                            />
                          </div>

                          <select
                            value={sortBy}
                            onChange={(e) =>
                              setSortBy(
                                e.target.value as 'NEWEST' | 'PRICE_ASC' | 'PRICE_DESC'
                              )
                            }
                            aria-label="Ordenar productos"
                            className="bg-th-card border border-th-accent/25 rounded-lg px-3 py-2 text-xs text-th-glow focus:outline-none focus:border-th-accent"
                          >
                            <option value="NEWEST">Más nuevos</option>
                            <option value="PRICE_ASC">Menor precio</option>
                            <option value="PRICE_DESC">Mayor precio</option>
                          </select>
                        </div>
                      </div>
                    </ScrollReveal>

                    {filteredProducts.length === 0 ? (
                      <div className="bg-th-card border border-th-accent/25 rounded-2xl p-10 text-center space-y-3">
                        <p className="text-sm text-th-muted">
                          No encontramos productos para esa búsqueda o categoría.
                        </p>
                        <button
                          onClick={() => {
                            setActiveFilter('INICIO');
                            setSearchQuery('');
                          }}
                          className="px-4 py-2 rounded-lg bg-th-accent/20 hover:bg-th-accent/30 border border-th-accent/40 text-xs font-semibold text-th-glow transition"
                        >
                          Ver todos los productos
                        </button>
                      </div>
                    ) : (
                      <section className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
                        {filteredProducts.map((product, idx) => (
                          <ScrollReveal
                            key={product.id}
                            direction="up"
                            delay={(idx % 3) * 120}
                            className="h-full"
                          >
                            <ProductCard
                              product={product}
                              onAddToCart={addToCart}
                              onSelectProduct={setSelectedProduct}
                            />
                          </ScrollReveal>
                        ))}
                      </section>
                    )}

                    {activeFilter === 'INICIO' && (
                      <>
                        <ScrollReveal direction="up">
                          <AboutSection
                            title={config.aboutTitle || DEFAULT_STORE_CONFIG.aboutTitle!}
                            text={config.aboutText || DEFAULT_STORE_CONFIG.aboutText!}
                            imageUrl={config.aboutImageUrl}
                          />
                        </ScrollReveal>
                        <ScrollReveal direction="up">
                          <FaqSection faqs={faqs} />
                        </ScrollReveal>
                        <ScrollReveal direction="up">
                          <CustomOrderSection
                            whatsappPhone={config.whatsappPhone}
                            onToast={showToast}
                          />
                        </ScrollReveal>
                        <ScrollReveal direction="up">
                          <InquirySection onToast={showToast} />
                        </ScrollReveal>
                      </>
                    )}
                  </>
                )}
                </div>
              </main>

              <footer className="max-w-5xl mx-auto px-4 pt-8 pb-24 sm:pb-16 sm:pr-20 mt-8 border-t border-th-accent/20 shadow-[0_-1px_0_rgb(var(--th-glow)/0.06)] space-y-4 text-xs text-th-muted/75">
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3.5">
                    <img
                      src="/logo.jpg?v=2"
                      alt="EMILYY STORE"
                      className="w-[150px] sm:w-[180px] h-[54px] sm:h-[64px] rounded-xl object-cover object-center border border-th-accent/35 shadow-[0_0_16px_rgb(var(--th-accent)/0.28)]"
                    />
                    <span>© {new Date().getFullYear()} EMILYY STORE</span>
                    {config.instagramUrl && (
                      <a
                        href={config.instagramUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-th-card border border-th-accent/30 text-th-glow hover:border-th-accent hover:shadow-[0_0_12px_rgb(var(--th-accent)/0.25)] transition"
                      >
                        Instagram
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {config.tiktokUrl && (
                      <a
                        href={config.tiktokUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-th-card border border-th-accent/30 text-th-glow hover:border-th-accent hover:shadow-[0_0_12px_rgb(var(--th-accent)/0.25)] transition"
                      >
                        TikTok
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  <button
                    onClick={handleOpenAdmin}
                    className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full border border-th-accent/25 text-th-muted hover:text-th-glow hover:border-th-accent/50 hover:bg-th-accent/10 transition shrink-0"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    <span>Panel Admin</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-3 border-t border-th-accent/10 text-[11px] text-th-muted">
                  <span className="text-th-muted/75 font-medium">Medios de pago:</span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-th-card/80 border border-th-accent/20 text-th-glow">
                    <Wallet className="w-3 h-3 text-th-accent" />
                    Mercado Pago
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-th-card/80 border border-th-accent/20 text-th-glow">
                    <Landmark className="w-3 h-3 text-th-accent" />
                    Transferencia
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-th-card/80 border border-th-accent/20 text-th-glow">
                    <CreditCard className="w-3 h-3 text-th-accent" />
                    Tarjetas
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-th-card/80 border border-th-accent/20 text-th-glow">
                    <Banknote className="w-3 h-3 text-th-accent" />
                    Efectivo
                  </span>
                </div>
              </footer>
            </>
          )}

          {view === 'ADMIN' && (
            <AdminPanel
              adminPin={adminPin}
              config={config}
              slides={slides}
              products={products}
              storageMode={storageMode}
              defaultCategories={DEFAULT_CATEGORIES}
              onConfigUpdated={setConfig}
              onSlidesChange={setSlides}
              onProductsChange={setProducts}
              onFaqsChange={setFaqs}
              onHasActiveCouponsChange={setHasActiveCoupons}
              onProductDeletedFromCatalog={handleProductDeleted}
              onResetSlideIndex={() => setCurrentSlideIndex(0)}
              onOverlayChange={setIsAdminModalOpen}
              onToast={showToast}
              onApiError={handleAdminApiError}
            />
          )}
        </>
      )}
      </div>

      {view === 'STORE' && <SpotifyPlayer spotifyUrl={config.spotifyUrl} />}

      {showFloatingWhatsapp && (
        <a
          href={`https://wa.me/${cleanWhatsappPhone}`}
          target="_blank"
          rel="noopener noreferrer"
          className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 p-3.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-th-bg shadow-[0_0_20px_rgba(16,185,129,0.45)] animate-float-slow transition hover:scale-105 active:scale-95"
          title="Escribinos por WhatsApp"
          aria-label="Contactar por WhatsApp"
        >
          <MessageCircle className="w-5 h-5" />
        </a>
      )}

      <ProductDetailModal
        product={selectedProduct}
        sizeGuide={config.sizeGuide}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={addToCart}
      />

      <CartDrawer
        isOpen={isCartOpen}
        cart={cart}
        postalCode={postalCode}
        shippingCost={shippingCost}
        subtotal={subtotal}
        discountAmount={discountAmount}
        freeShippingThreshold={effectiveFreeShippingThreshold}
        hasActiveCoupons={hasActiveCoupons}
        appliedCoupon={appliedCoupon}
        isValidatingCoupon={isValidatingCoupon}
        customerName={customerName}
        paymentMethod={paymentMethod}
        onClose={() => setIsCartOpen(false)}
        onUpdateQty={updateCartQty}
        onPostalCodeChange={handlePostalCodeChange}
        onCalculateShipping={handleCalculateShipping}
        onApplyCoupon={handleApplyCoupon}
        onRemoveCoupon={() => setAppliedCoupon(null)}
        onCustomerNameChange={setCustomerName}
        onPaymentMethodChange={setPaymentMethod}
        onCheckoutWhatsApp={handleCheckoutWhatsApp}
      />

      <AdminLoginModal
        isOpen={isPinModalOpen}
        pinInput={pinInput}
        pinError={pinError}
        isVerifying={isVerifyingPin}
        onPinChange={setPinInput}
        onSubmit={handleVerifyPinSubmit}
        onClose={() => setIsPinModalOpen(false)}
      />
    </div>
  );
}
