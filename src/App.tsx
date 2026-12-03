import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  Edit3,
  Eye,
  Loader2,
  Lock,
  LogOut,
  Minus,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShoppingBag,
  Trash2,
  Truck,
  Upload,
  X,
  AlertCircle,
} from 'lucide-react';
import {
  ApiError,
  createProduct,
  createSlide,
  deleteProduct,
  deleteSlide,
  fetchStore,
  updateProduct,
  updateStoreConfig,
  verifyAdminPin,
} from './api/storeApi';
import {
  CarouselSlide,
  CartItem,
  Product,
  StorageMode,
  StoreConfig,
} from './types/store';
import { compressImageFile } from './utils/imageUpload';

const CART_STORAGE_KEY = 'emilyy_cart';
const ADMIN_PIN_STORAGE_KEY = 'emilyy_admin_pin';
const FREE_SHIPPING_THRESHOLD = 40000;

const NAV_TABS = [
  'INICIO',
  'PRODUCTOS',
  'AIRBAG',
  'M. BECERRA',
  'PERSONALIZADO',
  'BUZOS',
  'ACCESORIOS',
] as const;

const DEFAULT_STORE_CONFIG: StoreConfig = {
  noticeText:
    'Envíos gratis superando los $40.000 — Entregas inmediatas en Merlo y envíos a todo el país',
  noticeActive: true,
  whatsappPhone: '5491126237750',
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

function calculateShippingFee(cpInput: string, currentSubtotal: number): number | null {
  const trimmed = cpInput.trim();
  if (!trimmed) return null;
  if (currentSubtotal >= FREE_SHIPPING_THRESHOLD) return 0;
  const cp = parseInt(trimmed, 10);
  if (!Number.isNaN(cp) && cp >= 1700 && cp <= 1799) return 3500;
  return 6800;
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
  const [storageMode, setStorageMode] = useState<StorageMode>('local-json');

  const [isLoadingStore, setIsLoadingStore] = useState<boolean>(true);
  const [storeLoadError, setStoreLoadError] = useState<string | null>(null);

  const [view, setView] = useState<'STORE' | 'ADMIN'>('STORE');
  const [activeFilter, setActiveFilter] = useState<string>('INICIO');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [currentSlideIndex, setCurrentSlideIndex] = useState<number>(0);

  const [cart, setCart] = useState<CartItem[]>(loadInitialCart);
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [postalCode, setPostalCode] = useState<string>('');
  const [calculatedPostalCode, setCalculatedPostalCode] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<string>(
    'Transferencia / Mercado Pago'
  );

  // Admin auth
  const [adminPin, setAdminPin] = useState<string>(
    () => sessionStorage.getItem(ADMIN_PIN_STORAGE_KEY) || ''
  );
  const [isPinModalOpen, setIsPinModalOpen] = useState<boolean>(false);
  const [pinInput, setPinInput] = useState<string>('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [isVerifyingPin, setIsVerifyingPin] = useState<boolean>(false);

  // Admin drafts & modals
  const [noticeDraft, setNoticeDraft] = useState<string>(DEFAULT_STORE_CONFIG.noticeText);
  const [whatsappDraft, setWhatsappDraft] = useState<string>(
    DEFAULT_STORE_CONFIG.whatsappPhone || '5491126237750'
  );
  const [isSavingConfig, setIsSavingConfig] = useState<boolean>(false);

  const [newSlideUrl, setNewSlideUrl] = useState<string>('');
  const [newSlideUploadData, setNewSlideUploadData] = useState<string>('');
  const [newSlideTitle, setNewSlideTitle] = useState<string>('');
  const [newSlideSubtitle, setNewSlideSubtitle] = useState<string>('');
  const [isProcessingSlideImg, setIsProcessingSlideImg] = useState<boolean>(false);
  const [isAddingSlide, setIsAddingSlide] = useState<boolean>(false);

  const [isProductModalOpen, setIsProductModalOpen] = useState<boolean>(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isProcessingProductImg, setIsProcessingProductImg] = useState<boolean>(false);
  const [isSavingProduct, setIsSavingProduct] = useState<boolean>(false);
  const [confirmDeleteProduct, setConfirmDeleteProduct] = useState<Product | null>(null);
  const [busyProductId, setBusyProductId] = useState<string | null>(null);
  const [busySlideId, setBusySlideId] = useState<string | null>(null);

  const slideFileInputRef = useRef<HTMLInputElement | null>(null);
  const productFileInputRef = useRef<HTMLInputElement | null>(null);

  const [prodForm, setProdForm] = useState({
    name: '',
    price: '',
    artist: 'AIRBAG',
    category: 'PRENDAS',
    imageUrl: '',
    sizes: 'S, M, L, XL',
    observations: '',
    isNew: true,
  });

  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ id: Date.now(), type, message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const loadStore = useCallback(async () => {
    setIsLoadingStore(true);
    setStoreLoadError(null);
    try {
      const data = await fetchStore();
      setConfig(data.config);
      setSlides(data.slides);
      setProducts(data.products);
      setStorageMode(data.storageMode);
      setNoticeDraft(data.config.noticeText);
      setWhatsappDraft(data.config.whatsappPhone || '5491126237750');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'No se pudo cargar la tienda.';
      setStoreLoadError(message);
    } finally {
      setIsLoadingStore(false);
    }
  }, []);

  useEffect(() => {
    void loadStore();
  }, [loadStore]);

  // Persist cart in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  // Clamp carousel index safely if slides change
  useEffect(() => {
    if (slides.length === 0) {
      setCurrentSlideIndex(0);
    } else if (currentSlideIndex >= slides.length) {
      setCurrentSlideIndex(0);
    }
  }, [slides.length, currentSlideIndex]);

  // Auto-advance carousel every 6 seconds in STORE view
  useEffect(() => {
    if (view !== 'STORE' || slides.length <= 1) return;
    const interval = window.setInterval(() => {
      setCurrentSlideIndex((prev) => (prev + 1) % slides.length);
    }, 6000);
    return () => window.clearInterval(interval);
  }, [view, slides.length]);

  const handleAdminApiError = useCallback(
    (err: unknown, fallbackMessage: string) => {
      if (err instanceof ApiError && err.status === 401) {
        sessionStorage.removeItem(ADMIN_PIN_STORAGE_KEY);
        setAdminPin('');
        setPinInput('');
        setPinError('Tu sesión expiró o el PIN es incorrecto. Ingresalo nuevamente.');
        setIsPinModalOpen(true);
        showToast('PIN de administrador requerido.', 'error');
        return;
      }
      const message = err instanceof Error ? err.message : fallbackMessage;
      showToast(message, 'error');
    },
    [showToast]
  );

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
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
      return p.artist === activeFilter || p.category === activeFilter;
    });
  }, [products, activeFilter, searchQuery, view]);

  const addToCart = (product: Product, size = product.sizes[0] || 'Único') => {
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
  };

  const updateCartQty = (productId: string, size: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId && item.selectedSize === size
            ? { ...item, quantity: Math.max(0, item.quantity + delta) }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const subtotal = useMemo(
    () => cart.reduce((acc, item) => acc + item.product.price * item.quantity, 0),
    [cart]
  );

  const totalCartItems = useMemo(
    () => cart.reduce((acc, item) => acc + item.quantity, 0),
    [cart]
  );

  // Dynamically recompute shipping whenever subtotal or calculatedPostalCode changes
  const shippingCost = useMemo(() => {
    if (cart.length === 0 || !calculatedPostalCode) return null;
    return calculateShippingFee(calculatedPostalCode, subtotal);
  }, [cart.length, calculatedPostalCode, subtotal]);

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

  const handleCheckoutWhatsApp = () => {
    if (cart.length === 0) return;
    const rawPhone = (config.whatsappPhone || '5491126237750').replace(/\D/g, '');
    const phone = rawPhone || '5491126237750';

    const itemsText = cart
      .map(
        (i) =>
          `• ${i.quantity}x ${i.product.name} (Talle: ${i.selectedSize}) - $${(
            i.product.price * i.quantity
          ).toLocaleString('es-AR')}`
      )
      .join('\n');

    const total = subtotal + (shippingCost ?? 0);
    const shippingLabel =
      shippingCost === 0
        ? 'GRATIS'
        : shippingCost !== null
        ? `$${shippingCost.toLocaleString('es-AR')}`
        : 'A coordinar';

    const rawMessage = [
      '¡Hola Emilyy Store! Quiero realizar el siguiente pedido:',
      '',
      `*Cliente:* ${customerName.trim() || 'A confirmar'}`,
      '*Productos:*',
      itemsText,
      '',
      `*Subtotal:* $${subtotal.toLocaleString('es-AR')}`,
      `*Envío (CP ${calculatedPostalCode || postalCode.trim() || 'A coordinar'}):* ${shippingLabel}`,
      `*Pago:* ${paymentMethod}`,
      `*TOTAL:* $${total.toLocaleString('es-AR')}`,
    ].join('\n');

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
      setPinError('Ingresá el PIN de administrador.');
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
      setPinError(err instanceof Error ? err.message : 'PIN inválido.');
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

  const handleToggleNoticeActive = async () => {
    const nextActive = !config.noticeActive;
    try {
      const updated = await updateStoreConfig(adminPin, { noticeActive: nextActive });
      setConfig(updated);
      showToast(nextActive ? 'Aviso activado.' : 'Aviso desactivado.');
    } catch (err) {
      handleAdminApiError(err, 'No se pudo actualizar el estado del aviso.');
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingConfig(true);
    try {
      const updated = await updateStoreConfig(adminPin, {
        noticeText: noticeDraft.trim(),
        noticeActive: config.noticeActive,
        whatsappPhone: whatsappDraft.trim(),
      });
      setConfig(updated);
      setNoticeDraft(updated.noticeText);
      setWhatsappDraft(updated.whatsappPhone || whatsappDraft);
      showToast('Configuración guardada en la tienda.');
    } catch (err) {
      handleAdminApiError(err, 'No se pudo guardar la configuración.');
    } finally {
      setIsSavingConfig(false);
    }
  };

  const handleSlideFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsProcessingSlideImg(true);
    try {
      const dataUrl = await compressImageFile(file, {
        maxWidth: 1400,
        maxHeight: 900,
      });
      setNewSlideUploadData(dataUrl);
      setNewSlideUrl('');
      showToast('Foto del carrusel lista para agregar.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'No se pudo procesar la foto.',
        'error'
      );
    } finally {
      setIsProcessingSlideImg(false);
    }
  };

  const handleAddSlide = async (e: React.FormEvent) => {
    e.preventDefault();
    const imageSource = newSlideUploadData || newSlideUrl.trim();
    if (!imageSource) {
      showToast('Subí una foto o pegá una URL de imagen.', 'error');
      return;
    }
    setIsAddingSlide(true);
    try {
      const created = await createSlide(adminPin, {
        imageUrl: imageSource,
        title: newSlideTitle.trim() || 'NUEVO INGRESO',
        subtitle: newSlideSubtitle.trim() || 'Emilyy Store Merch',
      });
      setSlides((prev) => [...prev, created]);
      setNewSlideUrl('');
      setNewSlideUploadData('');
      setNewSlideTitle('');
      setNewSlideSubtitle('');
      showToast('Imagen agregada al carrusel.');
    } catch (err) {
      handleAdminApiError(err, 'No se pudo agregar la foto del carrusel.');
    } finally {
      setIsAddingSlide(false);
    }
  };

  const handleDeleteSlide = async (id: string) => {
    setBusySlideId(id);
    try {
      await deleteSlide(adminPin, id);
      setSlides((prev) => prev.filter((s) => s.id !== id));
      setCurrentSlideIndex(0);
      showToast('Foto eliminada del carrusel.');
    } catch (err) {
      handleAdminApiError(err, 'No se pudo eliminar la foto del carrusel.');
    } finally {
      setBusySlideId(null);
    }
  };

  const openNewProductModal = () => {
    setEditingProduct(null);
    setProdForm({
      name: '',
      price: '',
      artist: 'AIRBAG',
      category: 'PRENDAS',
      imageUrl: '',
      sizes: 'S, M, L, XL',
      observations: '',
      isNew: true,
    });
    setIsProductModalOpen(true);
  };

  const openEditProductModal = (prod: Product) => {
    setEditingProduct(prod);
    setProdForm({
      name: prod.name,
      price: String(prod.price),
      artist: prod.artist,
      category: prod.category,
      imageUrl: prod.imageUrl,
      sizes: prod.sizes.join(', '),
      observations: prod.observations || '',
      isNew: prod.isNew,
    });
    setIsProductModalOpen(true);
  };

  const handleProductFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsProcessingProductImg(true);
    try {
      const dataUrl = await compressImageFile(file, {
        maxWidth: 900,
        maxHeight: 900,
      });
      setProdForm((prev) => ({ ...prev, imageUrl: dataUrl }));
      showToast('Foto del producto cargada.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'No se pudo procesar la foto.',
        'error'
      );
    } finally {
      setIsProcessingProductImg(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedSizes = prodForm.sizes
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);

    const parsedPrice = Number(prodForm.price);
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      showToast('Ingresá un precio válido mayor a 0.', 'error');
      return;
    }

    const sizesToSave = parsedSizes.length > 0 ? parsedSizes : ['ÚNICO'];

    setIsSavingProduct(true);
    try {
      if (editingProduct) {
        const updated = await updateProduct(adminPin, editingProduct.id, {
          name: prodForm.name.trim(),
          price: parsedPrice,
          artist: prodForm.artist,
          category: prodForm.category,
          imageUrl: prodForm.imageUrl.trim() || editingProduct.imageUrl,
          sizes: sizesToSave,
          observations: prodForm.observations.trim(),
          isNew: prodForm.isNew,
        });
        setProducts((prev) =>
          prev.map((p) => (p.id === updated.id ? updated : p))
        );
        showToast('Producto actualizado.');
      } else {
        const created = await createProduct(adminPin, {
          name: prodForm.name.trim(),
          price: parsedPrice,
          artist: prodForm.artist,
          category: prodForm.category,
          imageUrl: prodForm.imageUrl.trim() || undefined,
          sizes: sizesToSave,
          observations: prodForm.observations.trim(),
          inStock: true,
          isNew: prodForm.isNew,
        });
        setProducts((prev) => [created, ...prev]);
        showToast('Producto creado.');
      }
      setIsProductModalOpen(false);
    } catch (err) {
      handleAdminApiError(err, 'No se pudo guardar el producto.');
    } finally {
      setIsSavingProduct(false);
    }
  };

  const toggleProductStock = async (prod: Product) => {
    setBusyProductId(prod.id);
    try {
      const updated = await updateProduct(adminPin, prod.id, {
        inStock: !prod.inStock,
      });
      setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      showToast(updated.inStock ? 'Stock activado.' : 'Producto pausado.');
    } catch (err) {
      handleAdminApiError(err, 'No se pudo cambiar el stock del producto.');
    } finally {
      setBusyProductId(null);
    }
  };

  const handleConfirmDeleteProduct = async () => {
    if (!confirmDeleteProduct) return;
    const targetId = confirmDeleteProduct.id;
    setBusyProductId(targetId);
    try {
      await deleteProduct(adminPin, targetId);
      setProducts((prev) => prev.filter((p) => p.id !== targetId));
      setCart((prev) => prev.filter((item) => item.product.id !== targetId));
      setConfirmDeleteProduct(null);
      showToast('Producto eliminado.');
    } catch (err) {
      handleAdminApiError(err, 'No se pudo eliminar el producto.');
    } finally {
      setBusyProductId(null);
    }
  };

  const prevSlide = () => {
    if (slides.length <= 1) return;
    setCurrentSlideIndex((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const nextSlide = () => {
    if (slides.length <= 1) return;
    setCurrentSlideIndex((prev) => (prev + 1) % slides.length);
  };

  return (
    <div className="min-h-screen bg-[#120d18] text-[#f5f0fa] font-sans selection:bg-[#b589f5] selection:text-[#120d18]">
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-[60] flex items-center gap-2 px-4 py-3 rounded-xl border shadow-xl text-xs font-semibold backdrop-blur-md transition ${
            toast.type === 'error'
              ? 'bg-rose-950/90 border-rose-500/50 text-rose-100'
              : 'bg-[#1b1424]/95 border-[#b589f5]/50 text-[#e9d8fd]'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-[#b589f5] shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {config.noticeActive && config.noticeText && (
        <div className="bg-gradient-to-r from-[#58288a] via-[#7b3fc4] to-[#58288a] text-white text-xs sm:text-sm py-2 px-4 text-center font-medium tracking-wide shadow-md">
          {config.noticeText}
        </div>
      )}

      <header className="sticky top-0 z-40 bg-[#120d18]/90 backdrop-blur-md border-b border-[#b589f5]/20">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {view === 'ADMIN' ? (
              <button
                onClick={() => setView('STORE')}
                className="p-2 rounded-full hover:bg-[#b589f5]/15 text-[#d7bbfc] transition"
                title="Volver a la tienda"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            ) : (
              <button
                onClick={handleOpenAdmin}
                className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full border border-[#b589f5]/30 text-[#d7bbfc] hover:bg-[#b589f5]/15 transition"
              >
                <Settings className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Admin</span>
              </button>
            )}
          </div>

          <button
            onClick={() => {
              setView('STORE');
              setActiveFilter('INICIO');
            }}
            className="text-center group"
          >
            <h1 className="font-serif text-2xl sm:text-3xl tracking-widest font-bold text-[#e9d8fd] drop-shadow-[0_0_12px_rgba(181,137,245,0.65)]">
              EMILYY
            </h1>
            <span className="block text-[10px] tracking-[0.35em] text-[#b589f5] -mt-1">
              STORE
            </span>
          </button>

          <div className="flex items-center gap-2 sm:gap-3">
            {view === 'STORE' ? (
              <button
                onClick={() => setIsCartOpen(true)}
                className="relative p-2 rounded-full hover:bg-[#b589f5]/15 text-[#e9d8fd] transition"
                aria-label="Abrir carrito"
              >
                <ShoppingBag className="w-5 h-5" />
                {totalCartItems > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-5 h-5 rounded-full bg-[#b589f5] text-[#120d18] text-xs font-bold flex items-center justify-center shadow-[0_0_10px_#b589f5]">
                    {totalCartItems}
                  </span>
                )}
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setView('STORE')}
                  className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full bg-[#b589f5]/20 text-[#e9d8fd] border border-[#b589f5]/40 hover:bg-[#b589f5]/30 transition"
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
          <nav className="max-w-5xl mx-auto px-4 border-t border-[#b589f5]/10 flex items-center gap-6 overflow-x-auto no-scrollbar py-2.5 text-xs tracking-wider font-medium">
            {NAV_TABS.map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveFilter(tab)}
                className={`whitespace-nowrap pb-1 border-b-2 transition ${
                  activeFilter === tab
                    ? 'border-[#b589f5] text-white'
                    : 'border-transparent text-[#a393b8] hover:text-[#e9d8fd]'
                }`}
              >
                {tab}
              </button>
            ))}
          </nav>
        )}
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
        <main className="max-w-5xl mx-auto px-4 py-10 space-y-6">
          <div className="rounded-2xl bg-[#1b1424] border border-[#b589f5]/20 aspect-[16/9] sm:aspect-[21/9] animate-pulse" />
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="bg-[#1b1424] border border-[#b589f5]/20 rounded-2xl p-3 space-y-3 animate-pulse"
              >
                <div className="aspect-square rounded-xl bg-[#271d33]" />
                <div className="h-4 bg-[#271d33] rounded w-3/4" />
                <div className="h-4 bg-[#271d33] rounded w-1/3" />
                <div className="h-8 bg-[#271d33] rounded-lg" />
              </div>
            ))}
          </div>
        </main>
      ) : (
        <>
          {view === 'STORE' && (
            <main className="max-w-5xl mx-auto px-4 pb-20">
              {slides.length > 0 && (
                <section className="relative mt-4 rounded-2xl overflow-hidden border border-[#b589f5]/30 shadow-[0_0_30px_rgba(139,92,246,0.18)] aspect-[16/9] sm:aspect-[21/9]">
                  <img
                    src={slides[currentSlideIndex]?.imageUrl}
                    alt={slides[currentSlideIndex]?.title || 'Banner Emilyy Store'}
                    className="w-full h-full object-cover transition-all duration-500"
                  />
                  {slides.length > 1 && (
                    <>
                      <button
                        onClick={prevSlide}
                        className="absolute left-3 top-1/2 -translate-y-1/2 z-10 p-2 rounded-full bg-[#120d18]/65 hover:bg-[#120d18]/90 text-white border border-[#b589f5]/30 transition"
                        aria-label="Banner anterior"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        onClick={nextSlide}
                        className="absolute right-3 top-1/2 -translate-y-1/2 z-10 p-2 rounded-full bg-[#120d18]/65 hover:bg-[#120d18]/90 text-white border border-[#b589f5]/30 transition"
                        aria-label="Siguiente banner"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#120d18] via-[#120d18]/45 to-transparent flex flex-col items-center justify-end pb-8 px-6 text-center">
                    {slides[currentSlideIndex]?.subtitle && (
                      <span className="text-xs uppercase tracking-[0.25em] text-[#d7bbfc] mb-1">
                        {slides[currentSlideIndex]?.subtitle}
                      </span>
                    )}
                    {slides[currentSlideIndex]?.title && (
                      <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white drop-shadow-[0_2px_12px_rgba(181,137,245,0.6)]">
                        {slides[currentSlideIndex]?.title}
                      </h2>
                    )}
                    <button
                      onClick={() => setActiveFilter('PRODUCTOS')}
                      className="mt-4 px-6 py-2 rounded-lg bg-[#6b3fa0]/80 hover:bg-[#7c4bb8] border border-[#d7bbfc]/50 text-white text-xs font-semibold tracking-widest uppercase shadow-[0_0_20px_rgba(181,137,245,0.45)] transition"
                    >
                      EXPLORAR
                    </button>

                    <div className="flex gap-2 mt-4">
                      {slides.map((s, idx) => (
                        <button
                          key={s.id}
                          onClick={() => setCurrentSlideIndex(idx)}
                          aria-label={`Ir al banner ${idx + 1}`}
                          className={`h-2 rounded-full transition-all ${
                            idx === currentSlideIndex
                              ? 'w-6 bg-[#b589f5]'
                              : 'w-2 bg-white/30'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </section>
              )}

              <section className="my-6 bg-[#1b1424] border border-[#b589f5]/20 rounded-xl p-4 flex items-center justify-center gap-4">
                <div className="p-2.5 rounded-full bg-[#b589f5]/15 text-[#d875ff]">
                  <Truck className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-sm font-bold tracking-wide text-white">
                    ENVIAMOS TU COMPRA
                  </h3>
                  <p className="text-xs text-[#b5a6c9]">
                    Entregas inmediatas en Merlo y envíos a todo el país
                  </p>
                </div>
              </section>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
                <div className="flex items-center gap-3">
                  <div className="h-[1px] w-8 bg-[#b589f5]/40" />
                  <h2 className="text-sm font-bold tracking-[0.2em] uppercase text-[#e9d8fd]">
                    {activeFilter === 'INICIO' ? 'DESTACADOS' : activeFilter}
                  </h2>
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-[#a393b8] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar prenda o artista..."
                    className="w-full bg-[#1b1424] border border-[#b589f5]/25 rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder-[#7d6d91] focus:outline-none focus:border-[#b589f5]"
                  />
                </div>
              </div>

              {filteredProducts.length === 0 ? (
                <div className="bg-[#1b1424] border border-[#b589f5]/25 rounded-2xl p-10 text-center space-y-3">
                  <p className="text-sm text-[#c7b8db]">
                    No encontramos productos para esa búsqueda o categoría.
                  </p>
                  <button
                    onClick={() => {
                      setActiveFilter('INICIO');
                      setSearchQuery('');
                    }}
                    className="px-4 py-2 rounded-lg bg-[#b589f5]/20 hover:bg-[#b589f5]/30 border border-[#b589f5]/40 text-xs font-semibold text-[#e9d8fd] transition"
                  >
                    Ver todos los productos
                  </button>
                </div>
              ) : (
                <section className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {filteredProducts.map((product) => (
                    <article
                      key={product.id}
                      className="bg-[#1b1424] border border-[#b589f5]/30 rounded-2xl p-3 flex flex-col justify-between hover:border-[#b589f5] hover:shadow-[0_0_20px_rgba(181,137,245,0.2)] transition group"
                    >
                      <div>
                        <div className="relative aspect-square rounded-xl overflow-hidden bg-[#120d18] mb-3">
                          <img
                            src={product.imageUrl}
                            alt={product.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                          />
                          {product.isNew && (
                            <span className="absolute top-2 left-2 bg-[#e9d8fd] text-[#120d18] text-[10px] font-extrabold px-2 py-0.5 rounded">
                              ¡NUEVO!
                            </span>
                          )}
                          <span className="absolute bottom-2 right-2 bg-[#120d18]/80 backdrop-blur-sm text-[#d7bbfc] text-[10px] px-2 py-0.5 rounded border border-[#b589f5]/30">
                            {product.artist}
                          </span>
                        </div>

                        <h3 className="text-sm font-semibold text-white line-clamp-2">
                          {product.name}
                        </h3>
                        {product.observations && (
                          <p className="text-[11px] text-[#9c8cb0] mt-1 line-clamp-1">
                            {product.observations}
                          </p>
                        )}
                      </div>

                      <div className="mt-3 pt-2 border-t border-[#b589f5]/10">
                        <div className="text-base font-bold text-[#e9d8fd] mb-2.5">
                          ${product.price.toLocaleString('es-AR')}
                        </div>

                        <div className="flex flex-wrap gap-1.5 mb-2">
                          {product.sizes.map((size) => (
                            <button
                              key={size}
                              onClick={() => addToCart(product, size)}
                              className="flex-1 min-w-[2.25rem] py-1 text-[10px] font-semibold rounded bg-[#271d33] hover:bg-[#b589f5] hover:text-[#120d18] text-[#d7bbfc] border border-[#b589f5]/25 transition"
                              title={`Agregar talle ${size}`}
                            >
                              {size}
                            </button>
                          ))}
                        </div>

                        <button
                          onClick={() => addToCart(product)}
                          className="w-full py-2 rounded-lg bg-[#b589f5] hover:bg-[#c8a4fa] text-[#120d18] font-bold text-xs flex items-center justify-center gap-1.5 shadow-[0_0_12px_rgba(181,137,245,0.35)] transition"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          Añadir al carrito
                        </button>
                      </div>
                    </article>
                  ))}
                </section>
              )}
            </main>
          )}

          {view === 'ADMIN' && (
            <main className="max-w-3xl mx-auto px-4 py-6 space-y-6 pb-24">
              <div className="text-center space-y-2">
                <h2 className="font-serif text-2xl font-bold text-[#e9d8fd] drop-shadow-[0_0_10px_rgba(181,137,245,0.6)]">
                  PANEL ADMIN
                </h2>
                <p className="text-xs text-[#a393b8]">
                  Editá avisos, fotos del carrusel y productos en tiempo real
                </p>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1b1424] border border-[#b589f5]/30 text-[11px] text-[#d7bbfc]">
                  <Database className="w-3.5 h-3.5 text-[#b589f5]" />
                  <span>
                    {storageMode === 'postgres'
                      ? 'Base de datos: PostgreSQL'
                      : 'Modo local (JSON)'}
                  </span>
                </div>
              </div>

              <section className="bg-[#1b1424] border border-[#b589f5]/35 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold tracking-wider uppercase text-white">
                    Avisos y WhatsApp
                  </h3>
                  <button
                    type="button"
                    onClick={() => void handleToggleNoticeActive()}
                    className={`w-12 h-6 rounded-full p-1 transition ${
                      config.noticeActive ? 'bg-[#b589f5]' : 'bg-[#2e233b]'
                    }`}
                    aria-label="Activar o desactivar barra de aviso"
                  >
                    <div
                      className={`w-4 h-4 rounded-full bg-white transition-transform ${
                        config.noticeActive ? 'translate-x-6' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <form onSubmit={handleSaveConfig} className="space-y-3">
                  <div>
                    <label className="block text-[11px] text-[#b5a6c9] mb-1">
                      Texto de la barra superior
                    </label>
                    <input
                      type="text"
                      value={noticeDraft}
                      onChange={(e) => setNoticeDraft(e.target.value)}
                      placeholder="Ej: Envíos gratis superando los $40.000"
                      className="w-full bg-[#120d18] border border-[#b589f5]/30 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#b589f5]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#b5a6c9] mb-1">
                      Número de WhatsApp para pedidos (código de país + área, sin +)
                    </label>
                    <input
                      type="text"
                      value={whatsappDraft}
                      onChange={(e) => setWhatsappDraft(e.target.value)}
                      placeholder="Ej: 5491112345678"
                      className="w-full bg-[#120d18] border border-[#b589f5]/30 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#b589f5]"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isSavingConfig}
                      className="px-5 py-2 rounded-lg bg-[#b589f5] hover:bg-[#c8a4fa] disabled:opacity-60 text-[#120d18] font-bold text-xs tracking-wider uppercase flex items-center gap-1.5 transition"
                    >
                      {isSavingConfig && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      Guardar configuración
                    </button>
                  </div>
                </form>
              </section>

              <section className="bg-[#1b1424] border border-[#b589f5]/35 rounded-2xl p-5 space-y-4">
                <h3 className="text-sm font-bold tracking-wider uppercase text-white">
                  Carrusel Principal
                </h3>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {slides.map((slide) => (
                    <div
                      key={slide.id}
                      className="relative aspect-video rounded-xl overflow-hidden border border-[#b589f5]/30 group"
                    >
                      <img
                        src={slide.imageUrl}
                        alt={slide.title || 'Banner'}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        disabled={busySlideId === slide.id}
                        onClick={() => void handleDeleteSlide(slide.id)}
                        className="absolute top-2 right-2 p-1.5 rounded-full bg-white text-[#120d18] hover:bg-red-500 hover:text-white disabled:opacity-50 transition shadow"
                        title="Eliminar foto"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleAddSlide} className="space-y-3 pt-2">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="url"
                      value={newSlideUrl}
                      onChange={(e) => {
                        setNewSlideUrl(e.target.value);
                        if (newSlideUploadData) setNewSlideUploadData('');
                      }}
                      placeholder={
                        newSlideUploadData
                          ? 'Foto subida desde tu dispositivo (o pegá una URL)'
                          : 'Pegá la URL de la foto (https://...)'
                      }
                      className="flex-1 bg-[#120d18] border border-[#b589f5]/30 rounded-xl px-3 py-2 text-xs text-white"
                    />
                    <input
                      ref={slideFileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleSlideFileChange(e)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={isProcessingSlideImg}
                      onClick={() => slideFileInputRef.current?.click()}
                      className="py-2 px-4 rounded-xl border border-[#b589f5]/50 text-[#e9d8fd] hover:bg-[#b589f5]/15 disabled:opacity-60 font-semibold text-xs flex items-center justify-center gap-1.5 transition shrink-0"
                    >
                      {isProcessingSlideImg ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Procesando...
                        </>
                      ) : (
                        <>
                          <Upload className="w-3.5 h-3.5" />
                          Subir foto
                        </>
                      )}
                    </button>
                  </div>

                  {(newSlideUploadData || newSlideUrl.trim()) && (
                    <div className="flex items-center gap-3 bg-[#120d18] border border-[#b589f5]/25 rounded-xl p-2.5">
                      <img
                        src={newSlideUploadData || newSlideUrl.trim()}
                        alt="Vista previa del carrusel"
                        className="w-28 aspect-video rounded-lg object-cover bg-[#1b1424]"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-[#d7bbfc] font-medium truncate">
                          {newSlideUploadData
                            ? 'Foto lista desde tu dispositivo'
                            : 'Vista previa desde URL'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setNewSlideUploadData('');
                          setNewSlideUrl('');
                        }}
                        className="p-1.5 rounded-lg text-[#a393b8] hover:text-white hover:bg-[#b589f5]/15 transition"
                        title="Quitar foto"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  <div className="grid sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={newSlideTitle}
                      onChange={(e) => setNewSlideTitle(e.target.value)}
                      placeholder="Título (opcional)"
                      className="bg-[#120d18] border border-[#b589f5]/30 rounded-xl px-3 py-2 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={newSlideSubtitle}
                      onChange={(e) => setNewSlideSubtitle(e.target.value)}
                      placeholder="Subtítulo (opcional)"
                      className="bg-[#120d18] border border-[#b589f5]/30 rounded-xl px-3 py-2 text-xs text-white"
                    />
                    <button
                      type="submit"
                      disabled={isAddingSlide || isProcessingSlideImg}
                      className="py-2 px-4 rounded-xl bg-[#b589f5] hover:bg-[#c8a4fa] disabled:opacity-60 text-[#120d18] font-bold text-xs flex items-center justify-center gap-1.5 transition"
                    >
                      {isAddingSlide ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Plus className="w-4 h-4" />
                      )}
                      Agregar foto
                    </button>
                  </div>
                </form>
              </section>

              <section className="bg-[#1b1424] border border-[#b589f5]/35 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold tracking-wider uppercase text-white">
                    Catálogo y Productos ({products.length})
                  </h3>
                </div>

                <button
                  onClick={openNewProductModal}
                  className="w-full py-3 rounded-xl bg-[#b589f5] hover:bg-[#c8a4fa] text-[#120d18] font-bold text-sm flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(181,137,245,0.4)] transition"
                >
                  <Plus className="w-5 h-5" />
                  Nuevo Producto
                </button>

                <div className="space-y-3 pt-2">
                  {products.map((prod) => (
                    <div
                      key={prod.id}
                      className="bg-[#120d18] border border-[#b589f5]/25 rounded-xl p-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={prod.imageUrl}
                          alt={prod.name}
                          className="w-14 h-14 rounded-lg object-cover bg-[#1b1424] shrink-0"
                        />
                        <div className="min-w-0">
                          <h4 className="text-sm font-semibold text-white truncate">
                            {prod.name}
                          </h4>
                          <p className="text-xs text-[#b589f5] font-bold">
                            ${prod.price.toLocaleString('es-AR')} • {prod.artist}
                          </p>
                          <span
                            className={`text-[11px] ${
                              prod.inStock ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {prod.inStock ? 'Stock activo' : 'Pausado sin stock'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => openEditProductModal(prod)}
                          className="p-2 rounded-lg bg-[#1b1424] text-[#d7bbfc] hover:bg-[#b589f5]/20 transition"
                          title="Editar producto"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>

                        <button
                          onClick={() => setConfirmDeleteProduct(prod)}
                          disabled={busyProductId === prod.id}
                          className="p-2 rounded-lg bg-[#1b1424] text-rose-300 hover:bg-rose-500/20 disabled:opacity-50 transition"
                          title="Eliminar producto"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>

                        <button
                          onClick={() => void toggleProductStock(prod)}
                          disabled={busyProductId === prod.id}
                          className={`w-11 h-6 rounded-full p-1 transition disabled:opacity-50 ${
                            prod.inStock ? 'bg-[#b589f5]' : 'bg-[#2e233b]'
                          }`}
                          title="Activar/Pausar stock"
                        >
                          <div
                            className={`w-4 h-4 rounded-full bg-white transition-transform ${
                              prod.inStock ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </main>
          )}
        </>
      )}

      {isCartOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex justify-end">
          <div className="w-full max-w-md bg-[#120d18] border-l border-[#b589f5]/30 h-full flex flex-col justify-between p-5 overflow-y-auto">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-[#b589f5]/20">
                <h2 className="font-serif text-xl font-bold text-[#e9d8fd] tracking-wider">
                  MI CARRITO
                </h2>
                <button
                  onClick={() => setIsCartOpen(false)}
                  className="p-2 rounded-full hover:bg-[#b589f5]/15 text-[#d7bbfc]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {cart.length === 0 ? (
                <p className="text-center text-sm text-[#a393b8] py-16">
                  Tu carrito está vacío. ¡Elegí tus prendas favoritas!
                </p>
              ) : (
                <div className="space-y-3 my-4">
                  {cart.map((item) => (
                    <div
                      key={`${item.product.id}-${item.selectedSize}`}
                      className="bg-[#1b1424] border border-[#b589f5]/25 rounded-xl p-3 flex items-center justify-between gap-3"
                    >
                      <img
                        src={item.product.imageUrl}
                        alt={item.product.name}
                        className="w-16 h-16 rounded-lg object-cover"
                      />
                      <div className="flex-1">
                        <h4 className="text-sm font-semibold text-white">
                          {item.product.name}
                        </h4>
                        <p className="text-xs text-[#a393b8]">
                          Talle: <strong className="text-[#d7bbfc]">{item.selectedSize}</strong>
                        </p>
                        <div className="flex items-center gap-2 mt-2">
                          <button
                            onClick={() =>
                              updateCartQty(item.product.id, item.selectedSize, -1)
                            }
                            className="w-6 h-6 rounded bg-[#271d33] flex items-center justify-center text-xs"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="text-xs font-bold w-4 text-center">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() =>
                              updateCartQty(item.product.id, item.selectedSize, 1)
                            }
                            className="w-6 h-6 rounded bg-[#271d33] flex items-center justify-center text-xs"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-white">
                          ${(item.product.price * item.quantity).toLocaleString('es-AR')}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {cart.length > 0 && (
              <div className="space-y-4 pt-4 border-t border-[#b589f5]/20">
                <div className="bg-[#1b1424] border border-[#b589f5]/25 rounded-xl p-3 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#d7bbfc]">
                    <Truck className="w-4 h-4 text-[#b589f5]" />
                    Calcular Envío
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={postalCode}
                      onChange={(e) => handlePostalCodeChange(e.target.value)}
                      placeholder="Ingresá tu código postal"
                      className="flex-1 bg-[#120d18] border border-[#b589f5]/30 rounded-lg px-3 py-1.5 text-xs text-white"
                    />
                    <button
                      onClick={handleCalculateShipping}
                      className="px-3 py-1.5 rounded-lg border border-[#b589f5] text-[#d7bbfc] text-xs font-semibold hover:bg-[#b589f5]/15"
                    >
                      CALCULAR
                    </button>
                  </div>
                  {subtotal < FREE_SHIPPING_THRESHOLD && (
                    <p className="text-[11px] text-[#9c8cb0]">
                      Te faltan ${(FREE_SHIPPING_THRESHOLD - subtotal).toLocaleString('es-AR')}{' '}
                      para envío gratis.
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Tu nombre y apellido"
                    className="w-full bg-[#1b1424] border border-[#b589f5]/25 rounded-lg px-3 py-2 text-xs text-white"
                  />
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full bg-[#1b1424] border border-[#b589f5]/25 rounded-lg px-3 py-2 text-xs text-white"
                  >
                    <option value="Transferencia / Mercado Pago">
                      Transferencia / Mercado Pago
                    </option>
                    <option value="Efectivo al retirar (Merlo)">
                      Efectivo al retirar (Merlo)
                    </option>
                  </select>
                </div>

                <div className="bg-[#1b1424] border border-[#b589f5]/40 rounded-xl p-4 space-y-2">
                  <div className="flex justify-between text-xs text-[#b5a6c9]">
                    <span>Subtotal:</span>
                    <span>${subtotal.toLocaleString('es-AR')}</span>
                  </div>
                  <div className="flex justify-between text-xs text-[#b5a6c9]">
                    <span>Envío:</span>
                    <span>
                      {shippingCost === null
                        ? 'A calcular'
                        : shippingCost === 0
                        ? 'GRATIS'
                        : `$${shippingCost.toLocaleString('es-AR')}`}
                    </span>
                  </div>
                  <div className="flex justify-between text-base font-bold text-white pt-2 border-t border-[#b589f5]/20">
                    <span>Total:</span>
                    <span>
                      ${(subtotal + (shippingCost ?? 0)).toLocaleString('es-AR')}
                    </span>
                  </div>

                  <button
                    onClick={handleCheckoutWhatsApp}
                    className="w-full mt-2 py-3 rounded-xl bg-[#b589f5] hover:bg-[#c8a4fa] text-[#120d18] font-extrabold text-xs tracking-wider uppercase flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(181,137,245,0.45)] transition"
                  >
                    <Send className="w-4 h-4" />
                    INICIAR COMPRA POR WHATSAPP
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {isPinModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleVerifyPinSubmit}
            className="w-full max-w-sm bg-[#1b1424] border border-[#b589f5]/40 rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[#e9d8fd]">
                <Lock className="w-4 h-4 text-[#b589f5]" />
                <h3 className="font-bold text-base">Acceso Panel Admin</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsPinModalOpen(false)}
                className="text-[#a393b8] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-[#a393b8]">
              Ingresá el PIN configurado en tu servidor (por defecto: <code className="text-[#d7bbfc]">1234</code>).
            </p>

            <input
              type="password"
              autoFocus
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="PIN de administrador"
              className="w-full bg-[#120d18] border border-[#b589f5]/30 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#b589f5]"
            />

            {pinError && <p className="text-xs text-rose-400">{pinError}</p>}

            <button
              type="submit"
              disabled={isVerifyingPin}
              className="w-full py-2.5 rounded-xl bg-[#b589f5] hover:bg-[#c8a4fa] disabled:opacity-60 text-[#120d18] font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition"
            >
              {isVerifyingPin && <Loader2 className="w-4 h-4 animate-spin" />}
              Ingresar
            </button>
          </form>
        </div>
      )}

      {isProductModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveProduct}
            className="w-full max-w-md bg-[#1b1424] border border-[#b589f5]/40 rounded-2xl p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-[#e9d8fd]">
                {editingProduct ? 'Editar Producto' : 'Nuevo Producto'}
              </h3>
              <button
                type="button"
                onClick={() => setIsProductModalOpen(false)}
                className="text-[#a393b8] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <input
              type="text"
              required
              value={prodForm.name}
              onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
              placeholder="Nombre de la prenda (ej: Top Sardelli 96)"
              className="w-full bg-[#120d18] border border-[#b589f5]/30 rounded-xl px-3 py-2 text-xs text-white"
            />

            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                required
                min="1"
                step="any"
                value={prodForm.price}
                onChange={(e) => setProdForm({ ...prodForm, price: e.target.value })}
                placeholder="Precio ($)"
                className="w-full bg-[#120d18] border border-[#b589f5]/30 rounded-xl px-3 py-2 text-xs text-white"
              />
              <select
                value={prodForm.artist}
                onChange={(e) => setProdForm({ ...prodForm, artist: e.target.value })}
                className="w-full bg-[#120d18] border border-[#b589f5]/30 rounded-xl px-3 py-2 text-xs text-white"
              >
                <option value="AIRBAG">AIRBAG</option>
                <option value="M. BECERRA">M. BECERRA</option>
                <option value="PERSONALIZADO">PERSONALIZADO</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={prodForm.category}
                onChange={(e) => setProdForm({ ...prodForm, category: e.target.value })}
                className="w-full bg-[#120d18] border border-[#b589f5]/30 rounded-xl px-3 py-2 text-xs text-white"
              >
                <option value="PRENDAS">PRENDAS / TOPS</option>
                <option value="BUZOS">BUZOS</option>
                <option value="ACCESORIOS">ACCESORIOS</option>
              </select>
              <input
                type="text"
                value={prodForm.sizes}
                onChange={(e) => setProdForm({ ...prodForm, sizes: e.target.value })}
                placeholder="Talles (ej: S, M, L)"
                className="w-full bg-[#120d18] border border-[#b589f5]/30 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>

            <div className="space-y-2">
              <div className="flex gap-2">
                <input
                  type="url"
                  value={prodForm.imageUrl.startsWith('data:image/') ? '' : prodForm.imageUrl}
                  onChange={(e) => setProdForm({ ...prodForm, imageUrl: e.target.value })}
                  placeholder={
                    prodForm.imageUrl.startsWith('data:image/')
                      ? 'Foto subida desde tu dispositivo (o pegá una nueva URL)'
                      : 'URL de la imagen o subí una foto'
                  }
                  className="flex-1 bg-[#120d18] border border-[#b589f5]/30 rounded-xl px-3 py-2 text-xs text-white"
                />
                <input
                  ref={productFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleProductFileChange(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isProcessingProductImg}
                  onClick={() => productFileInputRef.current?.click()}
                  className="px-3 py-2 rounded-xl border border-[#b589f5]/50 text-[#e9d8fd] hover:bg-[#b589f5]/15 disabled:opacity-60 font-semibold text-xs flex items-center gap-1.5 transition shrink-0"
                >
                  {isProcessingProductImg ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Procesando...
                    </>
                  ) : (
                    <>
                      <Upload className="w-3.5 h-3.5" />
                      Subir foto
                    </>
                  )}
                </button>
              </div>

              {prodForm.imageUrl && (
                <div className="flex items-center justify-between gap-3 bg-[#120d18] border border-[#b589f5]/25 rounded-xl p-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={prodForm.imageUrl}
                      alt="Vista previa del producto"
                      className="w-14 h-14 rounded-lg object-cover bg-[#1b1424] shrink-0"
                    />
                    <span className="text-[11px] text-[#d7bbfc] truncate">
                      {prodForm.imageUrl.startsWith('data:image/')
                        ? 'Imagen subida desde tu dispositivo'
                        : 'Imagen desde URL'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setProdForm({ ...prodForm, imageUrl: '' })}
                    className="text-[11px] px-2.5 py-1 rounded-lg border border-rose-500/30 text-rose-300 hover:bg-rose-500/15 transition shrink-0"
                  >
                    Quitar foto
                  </button>
                </div>
              )}
            </div>

            <textarea
              rows={2}
              value={prodForm.observations}
              onChange={(e) =>
                setProdForm({ ...prodForm, observations: e.target.value })
              }
              placeholder="Observaciones (tela, tipo de estampa, tiempos de entrega...)"
              className="w-full bg-[#120d18] border border-[#b589f5]/30 rounded-xl px-3 py-2 text-xs text-white"
            />

            <label className="flex items-center gap-2 text-xs text-[#d7bbfc] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={prodForm.isNew}
                onChange={(e) => setProdForm({ ...prodForm, isNew: e.target.checked })}
                className="rounded border-[#b589f5]/40 bg-[#120d18] text-[#b589f5] focus:ring-[#b589f5]"
              />
              Mostrar etiqueta "¡NUEVO!" en el catálogo
            </label>

            <button
              type="submit"
              disabled={isSavingProduct}
              className="w-full py-2.5 rounded-xl bg-[#b589f5] hover:bg-[#c8a4fa] disabled:opacity-60 text-[#120d18] font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition"
            >
              {isSavingProduct && <Loader2 className="w-4 h-4 animate-spin" />}
              Guardar Producto
            </button>
          </form>
        </div>
      )}

      {confirmDeleteProduct && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#1b1424] border border-rose-500/40 rounded-2xl p-5 space-y-4">
            <h3 className="font-bold text-base text-white">Eliminar producto</h3>
            <p className="text-xs text-[#c7b8db]">
              ¿Seguro que querés eliminar{' '}
              <strong className="text-white">{confirmDeleteProduct.name}</strong>? Esta
              acción no se puede deshacer.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteProduct(null)}
                className="px-4 py-2 rounded-lg border border-[#b589f5]/30 text-xs text-[#d7bbfc] hover:bg-[#b589f5]/10"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={busyProductId === confirmDeleteProduct.id}
                onClick={() => void handleConfirmDeleteProduct()}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-xs font-bold text-white flex items-center gap-1.5"
              >
                {busyProductId === confirmDeleteProduct.id && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
