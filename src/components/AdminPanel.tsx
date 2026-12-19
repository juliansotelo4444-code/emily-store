import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Database,
  Edit3,
  HelpCircle,
  Loader2,
  MessageSquareWarning,
  Palette,
  Plus,
  RefreshCw,
  Ruler,
  Share2,
  Tag,
  Trash2,
  Truck,
  Upload,
  X,
} from 'lucide-react';
import {
  createProduct,
  createSlide,
  deleteInquiry,
  deleteProduct,
  deleteSlide,
  fetchInquiries,
  updateInquiryStatus,
  updateProduct,
  updateStoreConfig,
} from '../api/storeApi';
import {
  CarouselSlide,
  FaqItem,
  Inquiry,
  Product,
  StorageMode,
  StoreConfig,
} from '../types/store';
import { handleImageError } from '../utils/imageFallback';
import { compressImageFile } from '../utils/imageUpload';
import { STORE_THEMES, StoreThemeId } from '../utils/themes';
import { AdminExtraSections } from './AdminExtraSections';

const BASE_ARTISTS = ['AIRBAG', 'M. BECERRA', 'PERSONALIZADO'];
const BASE_CATEGORIES = ['PRENDAS', 'BUZOS', 'ACCESORIOS'];

interface AdminPanelProps {
  adminPin: string;
  config: StoreConfig;
  slides: CarouselSlide[];
  products: Product[];
  storageMode: StorageMode;
  defaultCategories: string[];
  onConfigUpdated: (updated: StoreConfig) => void;
  onSlidesChange: React.Dispatch<React.SetStateAction<CarouselSlide[]>>;
  onProductsChange: React.Dispatch<React.SetStateAction<Product[]>>;
  onFaqsChange: (faqs: FaqItem[]) => void;
  onHasActiveCouponsChange: (hasActive: boolean) => void;
  onProductDeletedFromCatalog: (productId: string) => void;
  onResetSlideIndex: () => void;
  onOverlayChange: (isOpen: boolean) => void;
  onToast: (message: string, type?: 'success' | 'error') => void;
  onApiError: (err: unknown, fallbackMessage: string) => void;
}

export function AdminPanel({
  adminPin,
  config,
  slides,
  products,
  storageMode,
  defaultCategories,
  onConfigUpdated,
  onSlidesChange,
  onProductsChange,
  onFaqsChange,
  onHasActiveCouponsChange,
  onProductDeletedFromCatalog,
  onResetSlideIndex,
  onOverlayChange,
  onToast,
  onApiError,
}: AdminPanelProps) {
  const [noticeDraft, setNoticeDraft] = useState<string>(config.noticeText);
  const [whatsappDraft, setWhatsappDraft] = useState<string>(
    config.whatsappPhone || '5491100000000'
  );
  const [isSavingConfig, setIsSavingConfig] = useState<boolean>(false);
  const [savingThemeId, setSavingThemeId] = useState<StoreThemeId | null>(null);
  const [shippingLocalDraft, setShippingLocalDraft] = useState<string>(
    String(config.shippingLocalPrice ?? 7000)
  );
  const [shippingNationalDraft, setShippingNationalDraft] = useState<string>(
    String(config.shippingNationalPrice ?? 7000)
  );
  const [freeShippingThresholdDraft, setFreeShippingThresholdDraft] =
    useState<string>(String(config.freeShippingThreshold ?? 40000));
  const [isSavingShipping, setIsSavingShipping] = useState<boolean>(false);

  const [instagramDraft, setInstagramDraft] = useState<string>(
    config.instagramUrl || ''
  );
  const [tiktokDraft, setTiktokDraft] = useState<string>(
    config.tiktokUrl || ''
  );
  const [spotifyDraft, setSpotifyDraft] = useState<string>(
    config.spotifyUrl || ''
  );
  const [sizeGuideDraft, setSizeGuideDraft] = useState<string>(
    config.sizeGuide || ''
  );
  const [isSavingExtrasConfig, setIsSavingExtrasConfig] =
    useState<boolean>(false);

  const [aboutTitleDraft, setAboutTitleDraft] = useState<string>(
    config.aboutTitle || '¿Quiénes somos?'
  );
  const [aboutTextDraft, setAboutTextDraft] = useState<string>(
    config.aboutText || ''
  );
  const [aboutImageDraft, setAboutImageDraft] = useState<string>(
    config.aboutImageUrl || ''
  );
  const [isProcessingAboutImg, setIsProcessingAboutImg] =
    useState<boolean>(false);
  const [isSavingAbout, setIsSavingAbout] = useState<boolean>(false);

  const [newCategoryInput, setNewCategoryInput] = useState<string>('');
  const [isSavingCategories, setIsSavingCategories] = useState<boolean>(false);

  const [newSlideUrl, setNewSlideUrl] = useState<string>('');
  const [newSlideUploadData, setNewSlideUploadData] = useState<string>('');
  const [newSlideTitle, setNewSlideTitle] = useState<string>('');
  const [newSlideSubtitle, setNewSlideSubtitle] = useState<string>('');
  const [isProcessingSlideImg, setIsProcessingSlideImg] = useState<boolean>(false);
  const [isAddingSlide, setIsAddingSlide] = useState<boolean>(false);
  const [busySlideId, setBusySlideId] = useState<string | null>(null);

  const [isProductModalOpen, setIsProductModalOpen] = useState<boolean>(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isProcessingProductImg, setIsProcessingProductImg] = useState<boolean>(false);
  const [galleryUrlInput, setGalleryUrlInput] = useState<string>('');
  const [isProcessingGalleryImg, setIsProcessingGalleryImg] = useState<boolean>(false);
  const [isSavingProduct, setIsSavingProduct] = useState<boolean>(false);
  const [confirmDeleteProduct, setConfirmDeleteProduct] = useState<Product | null>(null);
  const [busyProductId, setBusyProductId] = useState<string | null>(null);

  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [isLoadingInquiries, setIsLoadingInquiries] = useState<boolean>(true);
  const [inquiryFilter, setInquiryFilter] = useState<'ALL' | 'PENDING' | 'PREGUNTA' | 'QUEJA'>('ALL');
  const [busyInquiryId, setBusyInquiryId] = useState<string | null>(null);

  const aboutFileInputRef = useRef<HTMLInputElement | null>(null);
  const slideFileInputRef = useRef<HTMLInputElement | null>(null);
  const productFileInputRef = useRef<HTMLInputElement | null>(null);
  const galleryFileInputRef = useRef<HTMLInputElement | null>(null);

  const activeCategories = useMemo(
    () =>
      config.categories && config.categories.length > 0
        ? config.categories
        : defaultCategories,
    [config.categories, defaultCategories]
  );

  const artistOptions = useMemo(
    () => Array.from(new Set([...BASE_ARTISTS, ...activeCategories])),
    [activeCategories]
  );

  const categoryOptions = useMemo(
    () => Array.from(new Set([...BASE_CATEGORIES, ...activeCategories])),
    [activeCategories]
  );

  const [prodForm, setProdForm] = useState({
    name: '',
    price: '',
    compareAtPrice: '',
    artist: 'AIRBAG',
    category: 'PRENDAS',
    imageUrl: '',
    galleryUrls: [] as string[],
    sizes: 'S, M, L, XL',
    observations: '',
    isNew: true,
  });

  useEffect(() => {
    setNoticeDraft(config.noticeText);
    setWhatsappDraft(config.whatsappPhone || '5491100000000');
    setAboutTitleDraft(config.aboutTitle || '¿Quiénes somos?');
    setAboutTextDraft(config.aboutText || '');
    setAboutImageDraft(config.aboutImageUrl || '');
    setInstagramDraft(config.instagramUrl || '');
    setTiktokDraft(config.tiktokUrl || '');
    setSpotifyDraft(config.spotifyUrl || '');
    setSizeGuideDraft(config.sizeGuide || '');
    setShippingLocalDraft(String(config.shippingLocalPrice ?? 7000));
    setShippingNationalDraft(String(config.shippingNationalPrice ?? 7000));
    setFreeShippingThresholdDraft(String(config.freeShippingThreshold ?? 40000));
  }, [config]);

  useEffect(() => {
    onOverlayChange(isProductModalOpen || Boolean(confirmDeleteProduct));
    return () => onOverlayChange(false);
  }, [isProductModalOpen, confirmDeleteProduct, onOverlayChange]);

  useEffect(() => {
    if (!isProductModalOpen && !confirmDeleteProduct) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmDeleteProduct) setConfirmDeleteProduct(null);
        else if (isProductModalOpen) setIsProductModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isProductModalOpen, confirmDeleteProduct]);

  const loadInquiries = useCallback(async () => {
    setIsLoadingInquiries(true);
    try {
      const list = await fetchInquiries(adminPin);
      setInquiries(list);
    } catch (err) {
      onApiError(err, 'No se pudieron cargar las consultas y sugerencias.');
    } finally {
      setIsLoadingInquiries(false);
    }
  }, [adminPin, onApiError]);

  useEffect(() => {
    void loadInquiries();
  }, [loadInquiries]);

  const pendingInquiriesCount = useMemo(
    () => inquiries.filter((i) => !i.resolved).length,
    [inquiries]
  );

  const filteredInquiries = useMemo(() => {
    return inquiries.filter((item) => {
      if (inquiryFilter === 'PENDING') return !item.resolved;
      if (inquiryFilter === 'PREGUNTA') return item.type === 'PREGUNTA';
      if (inquiryFilter === 'QUEJA') return item.type === 'QUEJA';
      return true;
    });
  }, [inquiries, inquiryFilter]);

  const handleSelectTheme = async (themeId: StoreThemeId) => {
    const currentTheme = config.theme || 'rose-y2k';
    if (savingThemeId || currentTheme === themeId) return;
    setSavingThemeId(themeId);
    try {
      const updated = await updateStoreConfig(adminPin, { theme: themeId });
      onConfigUpdated(updated);
      const themeLabel =
        STORE_THEMES.find((t) => t.id === themeId)?.name || themeId;
      onToast(`Estilo cambiado a "${themeLabel}".`);
    } catch (err) {
      onApiError(err, 'No se pudo cambiar el estilo de la página.');
    } finally {
      setSavingThemeId(null);
    }
  };

  const handleToggleNoticeActive = async () => {
    const nextActive = !config.noticeActive;
    try {
      const updated = await updateStoreConfig(adminPin, { noticeActive: nextActive });
      onConfigUpdated(updated);
      onToast(nextActive ? 'Aviso activado.' : 'Aviso desactivado.');
    } catch (err) {
      onApiError(err, 'No se pudo actualizar el estado del aviso.');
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
      onConfigUpdated(updated);
      onToast('Configuración guardada en la tienda.');
    } catch (err) {
      onApiError(err, 'No se pudo guardar la configuración.');
    } finally {
      setIsSavingConfig(false);
    }
  };

  const handleSaveShipping = async (e: React.FormEvent) => {
    e.preventDefault();
    const localPrice = Number(shippingLocalDraft);
    const nationalPrice = Number(shippingNationalDraft);
    const freeThreshold = Number(freeShippingThresholdDraft);

    if (
      shippingLocalDraft.trim() === '' ||
      shippingNationalDraft.trim() === '' ||
      freeShippingThresholdDraft.trim() === '' ||
      !Number.isFinite(localPrice) ||
      !Number.isFinite(nationalPrice) ||
      !Number.isFinite(freeThreshold) ||
      localPrice < 0 ||
      nationalPrice < 0 ||
      freeThreshold < 0
    ) {
      onToast('Ingresá montos válidos iguales o mayores a 0.', 'error');
      return;
    }

    setIsSavingShipping(true);
    try {
      const updated = await updateStoreConfig(adminPin, {
        shippingLocalPrice: localPrice,
        shippingNationalPrice: nationalPrice,
        freeShippingThreshold: freeThreshold,
      });
      onConfigUpdated(updated);
      onToast('Precios de envío actualizados.');
    } catch (err) {
      onApiError(err, 'No se pudieron guardar los precios de envío.');
    } finally {
      setIsSavingShipping(false);
    }
  };

  const handleSaveExtrasConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingExtrasConfig(true);
    try {
      const updated = await updateStoreConfig(adminPin, {
        instagramUrl: instagramDraft.trim() || null,
        tiktokUrl: tiktokDraft.trim() || null,
        spotifyUrl: spotifyDraft.trim() || null,
        sizeGuide: sizeGuideDraft.trim() || null,
      });
      onConfigUpdated(updated);
      onToast('Redes y guía de talles guardadas.');
    } catch (err) {
      onApiError(err, 'No se pudieron guardar las redes o la guía de talles.');
    } finally {
      setIsSavingExtrasConfig(false);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newCategoryInput.trim().toUpperCase();
    if (!cleaned) return;
    if (cleaned.length > 40) {
      onToast('El nombre de categoría no puede superar 40 caracteres.', 'error');
      return;
    }
    if (activeCategories.includes(cleaned)) {
      onToast('Esa categoría ya existe.', 'error');
      return;
    }

    setIsSavingCategories(true);
    try {
      const updated = await updateStoreConfig(adminPin, {
        categories: [...activeCategories, cleaned],
      });
      onConfigUpdated(updated);
      setNewCategoryInput('');
      onToast(`Categoría "${cleaned}" agregada.`);
    } catch (err) {
      onApiError(err, 'No se pudo agregar la categoría.');
    } finally {
      setIsSavingCategories(false);
    }
  };

  const handleRemoveCategory = async (categoryToRemove: string) => {
    if (activeCategories.length <= 1) {
      onToast('Debe quedar al menos una categoría activa.', 'error');
      return;
    }

    const nextCategories = activeCategories.filter((c) => c !== categoryToRemove);
    setIsSavingCategories(true);
    try {
      const updated = await updateStoreConfig(adminPin, {
        categories: nextCategories,
      });
      onConfigUpdated(updated);
      onToast(`Categoría "${categoryToRemove}" eliminada.`);
    } catch (err) {
      onApiError(err, 'No se pudo quitar la categoría.');
    } finally {
      setIsSavingCategories(false);
    }
  };

  const handleAboutFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsProcessingAboutImg(true);
    try {
      const dataUrl = await compressImageFile(file, {
        maxWidth: 1200,
        maxHeight: 1200,
      });
      setAboutImageDraft(dataUrl);
      onToast('Foto de "¿Quiénes somos?" cargada.');
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : 'No se pudo procesar la foto.',
        'error'
      );
    } finally {
      setIsProcessingAboutImg(false);
    }
  };

  const handleSaveAbout = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = aboutTitleDraft.trim();
    const trimmedText = aboutTextDraft.trim();
    if (!trimmedTitle || !trimmedText) {
      onToast('Completá el título y la descripción de "¿Quiénes somos?".', 'error');
      return;
    }

    setIsSavingAbout(true);
    try {
      const updated = await updateStoreConfig(adminPin, {
        aboutTitle: trimmedTitle,
        aboutText: trimmedText,
        aboutImageUrl: aboutImageDraft.trim() || null,
      });
      onConfigUpdated(updated);
      onToast('Sección "¿Quiénes somos?" actualizada.');
    } catch (err) {
      onApiError(err, 'No se pudo guardar la sección "¿Quiénes somos?".');
    } finally {
      setIsSavingAbout(false);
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
      onToast('Foto del carrusel lista para agregar.');
    } catch (err) {
      onToast(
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
      onToast('Subí una foto o pegá una URL de imagen.', 'error');
      return;
    }
    setIsAddingSlide(true);
    try {
      const created = await createSlide(adminPin, {
        imageUrl: imageSource,
        title: newSlideTitle.trim() || 'NUEVO INGRESO',
        subtitle: newSlideSubtitle.trim() || 'Emilyy Store Merch',
      });
      onSlidesChange((prev) => [...prev, created]);
      setNewSlideUrl('');
      setNewSlideUploadData('');
      setNewSlideTitle('');
      setNewSlideSubtitle('');
      onToast('Imagen agregada al carrusel.');
    } catch (err) {
      onApiError(err, 'No se pudo agregar la foto del carrusel.');
    } finally {
      setIsAddingSlide(false);
    }
  };

  const handleDeleteSlide = async (id: string) => {
    setBusySlideId(id);
    try {
      await deleteSlide(adminPin, id);
      onSlidesChange((prev) => prev.filter((s) => s.id !== id));
      onResetSlideIndex();
      onToast('Foto eliminada del carrusel.');
    } catch (err) {
      onApiError(err, 'No se pudo eliminar la foto del carrusel.');
    } finally {
      setBusySlideId(null);
    }
  };

  const openNewProductModal = () => {
    setEditingProduct(null);
    setGalleryUrlInput('');
    setProdForm({
      name: '',
      price: '',
      compareAtPrice: '',
      artist: artistOptions[0] || 'AIRBAG',
      category: categoryOptions[0] || 'PRENDAS',
      imageUrl: '',
      galleryUrls: [],
      sizes: 'S, M, L, XL',
      observations: '',
      isNew: true,
    });
    setIsProductModalOpen(true);
  };

  const openEditProductModal = (prod: Product) => {
    setEditingProduct(prod);
    setGalleryUrlInput('');
    setProdForm({
      name: prod.name,
      price: String(prod.price),
      compareAtPrice: prod.compareAtPrice ? String(prod.compareAtPrice) : '',
      artist: prod.artist,
      category: prod.category,
      imageUrl: prod.imageUrl,
      galleryUrls: Array.isArray(prod.galleryUrls) ? [...prod.galleryUrls] : [],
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
      onToast('Foto principal cargada.');
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : 'No se pudo procesar la foto.',
        'error'
      );
    } finally {
      setIsProcessingProductImg(false);
    }
  };

  const handleGalleryFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (prodForm.galleryUrls.length >= 4) {
      onToast('Podés agregar hasta 4 fotos adicionales por producto.', 'error');
      return;
    }
    setIsProcessingGalleryImg(true);
    try {
      const dataUrl = await compressImageFile(file, {
        maxWidth: 900,
        maxHeight: 900,
      });
      setProdForm((prev) => ({
        ...prev,
        galleryUrls: [...prev.galleryUrls, dataUrl],
      }));
      onToast('Foto adicional agregada a la galería.');
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : 'No se pudo procesar la foto.',
        'error'
      );
    } finally {
      setIsProcessingGalleryImg(false);
    }
  };

  const handleAddGalleryUrl = () => {
    const trimmed = galleryUrlInput.trim();
    if (!trimmed) return;
    if (prodForm.galleryUrls.length >= 4) {
      onToast('Podés agregar hasta 4 fotos adicionales por producto.', 'error');
      return;
    }
    setProdForm((prev) => ({
      ...prev,
      galleryUrls: Array.from(new Set([...prev.galleryUrls, trimmed])),
    }));
    setGalleryUrlInput('');
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedSizes = prodForm.sizes
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);

    const parsedPrice = Number(prodForm.price);
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      onToast('Ingresá un precio válido mayor a 0.', 'error');
      return;
    }

    let compareAtPrice: number | null = null;
    if (prodForm.compareAtPrice.trim()) {
      const parsedCompare = Number(prodForm.compareAtPrice);
      if (!Number.isFinite(parsedCompare) || parsedCompare <= 0) {
        onToast('El precio anterior debe ser mayor a 0.', 'error');
        return;
      }
      compareAtPrice = parsedCompare;
    }

    const sizesToSave = parsedSizes.length > 0 ? parsedSizes : ['ÚNICO'];

    setIsSavingProduct(true);
    try {
      if (editingProduct) {
        const updated = await updateProduct(adminPin, editingProduct.id, {
          name: prodForm.name.trim(),
          price: parsedPrice,
          compareAtPrice,
          artist: prodForm.artist,
          category: prodForm.category,
          imageUrl: prodForm.imageUrl.trim() || editingProduct.imageUrl,
          galleryUrls: prodForm.galleryUrls,
          sizes: sizesToSave,
          observations: prodForm.observations.trim(),
          isNew: prodForm.isNew,
        });
        onProductsChange((prev) =>
          prev.map((p) => (p.id === updated.id ? updated : p))
        );
        onToast('Producto actualizado.');
      } else {
        const created = await createProduct(adminPin, {
          name: prodForm.name.trim(),
          price: parsedPrice,
          compareAtPrice,
          artist: prodForm.artist,
          category: prodForm.category,
          imageUrl: prodForm.imageUrl.trim() || undefined,
          galleryUrls: prodForm.galleryUrls,
          sizes: sizesToSave,
          observations: prodForm.observations.trim(),
          inStock: true,
          isNew: prodForm.isNew,
        });
        onProductsChange((prev) => [created, ...prev]);
        onToast('Producto creado.');
      }
      setIsProductModalOpen(false);
    } catch (err) {
      onApiError(err, 'No se pudo guardar el producto.');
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
      onProductsChange((prev) =>
        prev.map((p) => (p.id === updated.id ? updated : p))
      );
      onToast(updated.inStock ? 'Stock activado.' : 'Producto pausado.');
    } catch (err) {
      onApiError(err, 'No se pudo cambiar el stock del producto.');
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
      onProductsChange((prev) => prev.filter((p) => p.id !== targetId));
      onProductDeletedFromCatalog(targetId);
      setConfirmDeleteProduct(null);
      onToast('Producto eliminado.');
    } catch (err) {
      onApiError(err, 'No se pudo eliminar el producto.');
    } finally {
      setBusyProductId(null);
    }
  };

  const handleToggleInquiryResolved = async (item: Inquiry) => {
    setBusyInquiryId(item.id);
    try {
      const updated = await updateInquiryStatus(adminPin, item.id, !item.resolved);
      setInquiries((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
      onToast(updated.resolved ? 'Marcada como resuelta.' : 'Reabierta como pendiente.');
    } catch (err) {
      onApiError(err, 'No se pudo actualizar la consulta.');
    } finally {
      setBusyInquiryId(null);
    }
  };

  const handleDeleteInquiry = async (id: string) => {
    setBusyInquiryId(id);
    try {
      await deleteInquiry(adminPin, id);
      setInquiries((prev) => prev.filter((i) => i.id !== id));
      onToast('Consulta eliminada.');
    } catch (err) {
      onApiError(err, 'No se pudo eliminar la consulta.');
    } finally {
      setBusyInquiryId(null);
    }
  };

  const modalArtistOptions = useMemo(() => {
    if (prodForm.artist && !artistOptions.includes(prodForm.artist)) {
      return [...artistOptions, prodForm.artist];
    }
    return artistOptions;
  }, [artistOptions, prodForm.artist]);

  const modalCategoryOptions = useMemo(() => {
    if (prodForm.category && !categoryOptions.includes(prodForm.category)) {
      return [...categoryOptions, prodForm.category];
    }
    return categoryOptions;
  }, [categoryOptions, prodForm.category]);

  return (
    <main className="max-w-3xl mx-auto px-4 py-6 space-y-6 pb-24">
      <div className="text-center space-y-2">
        <img
          src="/logo.jpg?v=2"
          alt="EMILYY STORE"
          className="w-[180px] h-[64px] mx-auto rounded-xl object-cover object-center border border-th-accent/40 shadow-[0_0_18px_rgb(var(--th-accent)/0.35)]"
        />
        <h2 className="font-serif text-2xl font-bold text-th-glow drop-shadow-[0_0_10px_rgb(var(--th-accent)/0.6)]">
          PANEL ADMIN
        </h2>
        <p className="text-xs text-th-muted">
          Editá avisos, categorías, fotos del carrusel, productos y pedidos en tiempo real
        </p>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-th-card border border-th-accent/30 text-[11px] text-th-glow">
          <Database className="w-3.5 h-3.5 text-th-accent" />
          <span>
            {storageMode === 'postgres'
              ? 'Base de datos: PostgreSQL'
              : 'Modo local (JSON)'}
          </span>
        </div>
      </div>

      {/* Estilo visual de la tienda (10 temas) */}
      <section className="bg-th-card border border-th-accent/35 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-th-accent" />
            <h3 className="text-sm font-bold tracking-wider uppercase text-white">
              Estilo de la página (10 temas)
            </h3>
          </div>
          <span className="text-[11px] text-th-muted">
            Se aplica al instante en toda la tienda
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {STORE_THEMES.map((themeItem) => {
            const activeThemeId = config.theme || 'rose-y2k';
            const isActive = activeThemeId === themeItem.id;
            const isSavingThis = savingThemeId === themeItem.id;
            return (
              <button
                key={themeItem.id}
                type="button"
                disabled={Boolean(savingThemeId)}
                onClick={() => void handleSelectTheme(themeItem.id)}
                className={`text-left rounded-xl p-2.5 border flex flex-col justify-between gap-2 transition active:scale-[0.98] disabled:opacity-70 ${
                  isActive
                    ? 'bg-th-accent/15 border-th-accent shadow-[0_0_16px_rgb(var(--th-accent)/0.28)]'
                    : 'bg-th-bg border-th-accent/25 hover:border-th-accent/60'
                }`}
              >
                <div className="space-y-2 w-full">
                  <div className="flex h-3 w-full rounded-md overflow-hidden border border-white/10">
                    {themeItem.swatches.map((hex, idx) => (
                      <span
                        key={`${themeItem.id}-swatch-${idx}`}
                        className="flex-1 h-full"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white leading-tight">
                      {themeItem.name}
                    </p>
                    <p className="text-[10px] text-th-muted leading-snug mt-0.5 line-clamp-2">
                      {themeItem.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  {isSavingThis ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-th-glow">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      Aplicando...
                    </span>
                  ) : isActive ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-th-accent text-th-bg text-[10px] font-extrabold uppercase tracking-wide">
                      <CheckCircle2 className="w-3 h-3" />
                      Activo
                    </span>
                  ) : (
                    <span className="text-[10px] text-th-muted/75 font-medium">
                      Elegir
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Avisos y WhatsApp */}
      <section className="bg-th-card border border-th-accent/35 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold tracking-wider uppercase text-white">
            Avisos y WhatsApp
          </h3>
          <button
            type="button"
            onClick={() => void handleToggleNoticeActive()}
            className={`w-12 h-6 rounded-full p-1 transition ${
              config.noticeActive ? 'bg-th-accent' : 'bg-th-chip'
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
            <label className="block text-[11px] text-th-muted mb-1">
              Texto de la barra superior
            </label>
            <input
              type="text"
              value={noticeDraft}
              onChange={(e) => setNoticeDraft(e.target.value)}
              placeholder="Ej: Envíos gratis superando los $40.000"
              className="w-full bg-th-bg border border-th-accent/30 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-th-accent"
            />
          </div>

          <div>
            <label className="block text-[11px] text-th-muted mb-1">
              Número de WhatsApp para pedidos (código de país + área, sin +)
            </label>
            <input
              type="text"
              value={whatsappDraft}
              onChange={(e) => setWhatsappDraft(e.target.value)}
              placeholder="Ej: 5491112345678"
              className="w-full bg-th-bg border border-th-accent/30 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-th-accent"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSavingConfig}
              className="px-5 py-2 rounded-lg bg-th-accent hover:bg-th-glow disabled:opacity-60 text-th-bg font-bold text-xs tracking-wider uppercase flex items-center gap-1.5 transition"
            >
              {isSavingConfig && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Guardar configuración
            </button>
          </div>
        </form>
      </section>

      {/* Precios de Envío */}
      <section className="bg-th-card border border-th-accent/35 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Truck className="w-4 h-4 text-th-accent" />
            <h3 className="text-sm font-bold tracking-wider uppercase text-white">
              Precios de Envío
            </h3>
          </div>
          <span className="text-[11px] text-th-muted">
            Se aplican en el calculador del carrito
          </span>
        </div>

        <form onSubmit={handleSaveShipping} className="space-y-3">
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] text-th-muted mb-1">
                Envío local (Merlo / CP 1700–1799)
              </label>
              <input
                type="number"
                min="0"
                step="100"
                required
                value={shippingLocalDraft}
                onChange={(e) => setShippingLocalDraft(e.target.value)}
                placeholder="7000"
                className="w-full bg-th-bg border border-th-accent/30 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-th-accent"
              />
            </div>

            <div>
              <label className="block text-[11px] text-th-muted mb-1">
                Envío resto del país ($)
              </label>
              <input
                type="number"
                min="0"
                step="100"
                required
                value={shippingNationalDraft}
                onChange={(e) => setShippingNationalDraft(e.target.value)}
                placeholder="7000"
                className="w-full bg-th-bg border border-th-accent/30 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-th-accent"
              />
            </div>

            <div>
              <label className="block text-[11px] text-th-muted mb-1">
                Envío gratis desde ($, 0 = sin gratis)
              </label>
              <input
                type="number"
                min="0"
                step="500"
                required
                value={freeShippingThresholdDraft}
                onChange={(e) => setFreeShippingThresholdDraft(e.target.value)}
                placeholder="40000"
                className="w-full bg-th-bg border border-th-accent/30 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-th-accent"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSavingShipping}
              className="px-5 py-2 rounded-lg bg-th-accent hover:bg-th-glow disabled:opacity-60 text-th-bg font-bold text-xs tracking-wider uppercase flex items-center gap-1.5 transition"
            >
              {isSavingShipping && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Guardar precios de envío
            </button>
          </div>
        </form>
      </section>

      {/* Redes sociales y Guía de Talles */}
      <section className="bg-th-card border border-th-accent/35 rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Share2 className="w-4 h-4 text-th-accent" />
          <h3 className="text-sm font-bold tracking-wider uppercase text-white">
            Redes Sociales y Guía de Talles
          </h3>
        </div>

        <form onSubmit={handleSaveExtrasConfig} className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-th-muted mb-1">
                Link de Instagram (opcional)
              </label>
              <input
                type="url"
                value={instagramDraft}
                onChange={(e) => setInstagramDraft(e.target.value)}
                placeholder="https://www.instagram.com/..."
                className="w-full bg-th-bg border border-th-accent/30 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-th-muted mb-1">
                Link de TikTok (opcional)
              </label>
              <input
                type="url"
                value={tiktokDraft}
                onChange={(e) => setTiktokDraft(e.target.value)}
                placeholder="https://www.tiktok.com/@..."
                className="w-full bg-th-bg border border-th-accent/30 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-th-muted mb-1">
              Link de Spotify (música de fondo, opcional)
            </label>
            <input
              type="url"
              value={spotifyDraft}
              onChange={(e) => setSpotifyDraft(e.target.value)}
              placeholder="https://open.spotify.com/playlist/... o /track/..."
              className="w-full bg-th-bg border border-th-accent/30 rounded-xl px-3 py-2 text-xs text-white"
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-[11px] text-th-muted mb-1">
              <Ruler className="w-3.5 h-3.5 text-th-accent" />
              Guía de talles (se muestra en el detalle de cada prenda si completás este campo)
            </label>
            <textarea
              rows={3}
              maxLength={4000}
              value={sizeGuideDraft}
              onChange={(e) => setSizeGuideDraft(e.target.value)}
              placeholder="Ej: S: 48cm ancho x 66cm largo&#10;M: 51cm ancho x 69cm largo..."
              className="w-full bg-th-bg border border-th-accent/30 rounded-xl px-3 py-2 text-xs text-white"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSavingExtrasConfig}
              className="px-5 py-2 rounded-lg bg-th-accent hover:bg-th-glow disabled:opacity-60 text-th-bg font-bold text-xs tracking-wider uppercase flex items-center gap-1.5 transition"
            >
              {isSavingExtrasConfig && (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              )}
              Guardar redes y talles
            </button>
          </div>
        </form>
      </section>

      {/* Categorías */}
      <section className="bg-th-card border border-th-accent/35 rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Tag className="w-4 h-4 text-th-accent" />
          <h3 className="text-sm font-bold tracking-wider uppercase text-white">
            Categorías de Navegación
          </h3>
        </div>

        <div className="flex flex-wrap gap-2">
          {activeCategories.map((cat) => (
            <span
              key={cat}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-th-bg border border-th-accent/35 text-xs font-semibold text-th-glow"
            >
              <span>{cat}</span>
              <button
                type="button"
                disabled={isSavingCategories}
                onClick={() => void handleRemoveCategory(cat)}
                className="p-0.5 rounded-full text-th-muted hover:text-rose-400 hover:bg-rose-500/15 disabled:opacity-40 transition"
                title={`Quitar ${cat}`}
                aria-label={`Quitar categoría ${cat}`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </span>
          ))}
        </div>

        <form onSubmit={handleAddCategory} className="flex gap-2">
          <input
            type="text"
            maxLength={40}
            value={newCategoryInput}
            onChange={(e) => setNewCategoryInput(e.target.value)}
            placeholder="Nueva categoría (ej: REMERAS, GORRAS, DUKI...)"
            className="flex-1 bg-th-bg border border-th-accent/30 rounded-xl px-3 py-2 text-xs text-white"
          />
          <button
            type="submit"
            disabled={isSavingCategories || !newCategoryInput.trim()}
            className="px-4 py-2 rounded-xl bg-th-accent hover:bg-th-glow disabled:opacity-50 text-th-bg font-bold text-xs flex items-center gap-1.5 transition shrink-0"
          >
            {isSavingCategories ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            Agregar
          </button>
        </form>
      </section>

      {/* Carrusel Principal */}
      <section className="bg-th-card border border-th-accent/35 rounded-2xl p-5 space-y-4">
        <h3 className="text-sm font-bold tracking-wider uppercase text-white">
          Carrusel Principal
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {slides.map((slide) => (
            <div
              key={slide.id}
              className="relative aspect-video rounded-xl overflow-hidden border border-th-accent/30 group"
            >
              <img
                src={slide.imageUrl}
                alt={slide.title || 'Banner'}
                loading="lazy"
                decoding="async"
                onError={handleImageError}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                disabled={busySlideId === slide.id}
                onClick={() => void handleDeleteSlide(slide.id)}
                className="absolute top-2 right-2 p-1.5 rounded-full bg-white text-th-bg hover:bg-red-500 hover:text-white disabled:opacity-50 transition shadow"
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
              className="flex-1 bg-th-bg border border-th-accent/30 rounded-xl px-3 py-2 text-xs text-white"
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
              className="py-2 px-4 rounded-xl border border-th-accent/50 text-th-glow hover:bg-th-accent/15 disabled:opacity-60 font-semibold text-xs flex items-center justify-center gap-1.5 transition shrink-0"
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
            <div className="flex items-center gap-3 bg-th-bg border border-th-accent/25 rounded-xl p-2.5">
              <img
                src={newSlideUploadData || newSlideUrl.trim()}
                alt="Vista previa del carrusel"
                onError={handleImageError}
                className="w-28 aspect-video rounded-lg object-cover bg-th-card"
              />
              <div className="flex-1 min-w-0">
                <p className="text-xs text-th-glow font-medium truncate">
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
                className="p-1.5 rounded-lg text-th-muted hover:text-white hover:bg-th-accent/15 transition"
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
              className="bg-th-bg border border-th-accent/30 rounded-xl px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              value={newSlideSubtitle}
              onChange={(e) => setNewSlideSubtitle(e.target.value)}
              placeholder="Subtítulo (opcional)"
              className="bg-th-bg border border-th-accent/30 rounded-xl px-3 py-2 text-xs text-white"
            />
            <button
              type="submit"
              disabled={isAddingSlide || isProcessingSlideImg}
              className="py-2 px-4 rounded-xl bg-th-accent hover:bg-th-glow disabled:opacity-60 text-th-bg font-bold text-xs flex items-center justify-center gap-1.5 transition"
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

      {/* Catálogo y Productos */}
      <section className="bg-th-card border border-th-accent/35 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold tracking-wider uppercase text-white">
            Catálogo y Productos ({products.length})
          </h3>
        </div>

        <button
          onClick={openNewProductModal}
          className="w-full py-3 rounded-xl bg-th-accent hover:bg-th-glow text-th-bg font-bold text-sm flex items-center justify-center gap-2 shadow-[0_0_15px_rgb(var(--th-accent)/0.4)] transition"
        >
          <Plus className="w-5 h-5" />
          Nuevo Producto
        </button>

        <div className="space-y-3 pt-2">
          {products.map((prod) => (
            <div
              key={prod.id}
              className="bg-th-bg border border-th-accent/25 rounded-xl p-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-[200px] sm:min-w-0 flex-1">
                <img
                  src={prod.imageUrl}
                  alt={prod.name}
                  loading="lazy"
                  decoding="async"
                  onError={handleImageError}
                  className="w-14 h-14 rounded-lg object-cover bg-th-card shrink-0"
                />
                <div className="min-w-0">
                  <h4 className="text-sm font-semibold text-white truncate">
                    {prod.name}
                  </h4>
                  <p className="text-xs text-th-accent font-bold">
                    ${prod.price.toLocaleString('es-AR')}
                    {prod.compareAtPrice && prod.compareAtPrice > prod.price && (
                      <span className="text-th-muted/75 line-through ml-1.5 font-normal">
                        ${prod.compareAtPrice.toLocaleString('es-AR')}
                      </span>
                    )}
                    {' • '}
                    {prod.artist}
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

              <div className="flex items-center gap-2 shrink-0 ml-auto">
                <button
                  onClick={() => openEditProductModal(prod)}
                  className="p-2 rounded-lg bg-th-card text-th-glow hover:bg-th-accent/20 transition"
                  title="Editar producto"
                >
                  <Edit3 className="w-4 h-4" />
                </button>

                <button
                  onClick={() => setConfirmDeleteProduct(prod)}
                  disabled={busyProductId === prod.id}
                  className="p-2 rounded-lg bg-th-card text-rose-300 hover:bg-rose-500/20 disabled:opacity-50 transition"
                  title="Eliminar producto"
                >
                  <Trash2 className="w-4 h-4" />
                </button>

                <button
                  onClick={() => void toggleProductStock(prod)}
                  disabled={busyProductId === prod.id}
                  className={`w-11 h-6 rounded-full p-1 transition disabled:opacity-50 ${
                    prod.inStock ? 'bg-th-accent' : 'bg-th-chip'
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

      {/* Pedidos, Personalizados, Cupones y FAQ */}
      <AdminExtraSections
        adminPin={adminPin}
        onFaqsChange={onFaqsChange}
        onHasActiveCouponsChange={onHasActiveCouponsChange}
        onToast={onToast}
        onApiError={onApiError}
      />

      {/* Sección ¿Quiénes somos? */}
      <section className="bg-th-card border border-th-accent/35 rounded-2xl p-5 space-y-4">
        <h3 className="text-sm font-bold tracking-wider uppercase text-white">
          Sección "¿Quiénes somos?"
        </h3>

        <form onSubmit={handleSaveAbout} className="space-y-3">
          <div>
            <label className="block text-[11px] text-th-muted mb-1">
              Título de la sección
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={aboutTitleDraft}
              onChange={(e) => setAboutTitleDraft(e.target.value)}
              className="w-full bg-th-bg border border-th-accent/30 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-th-accent"
            />
          </div>

          <div>
            <label className="block text-[11px] text-th-muted mb-1">
              Descripción de la tienda
            </label>
            <textarea
              rows={4}
              required
              maxLength={3000}
              value={aboutTextDraft}
              onChange={(e) => setAboutTextDraft(e.target.value)}
              className="w-full bg-th-bg border border-th-accent/30 rounded-xl px-4 py-2.5 text-xs text-white leading-relaxed focus:outline-none focus:border-th-accent"
            />
          </div>

          <div>
            <label className="block text-[11px] text-th-muted mb-1">
              Foto de la sección (opcional)
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="url"
                value={aboutImageDraft.startsWith('data:') ? '' : aboutImageDraft}
                onChange={(e) => setAboutImageDraft(e.target.value)}
                placeholder={
                  aboutImageDraft.startsWith('data:')
                    ? 'Foto subida desde tu dispositivo'
                    : 'Pegá la URL de la foto (https://...)'
                }
                className="flex-1 bg-th-bg border border-th-accent/30 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-th-accent"
              />
              <input
                ref={aboutFileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleAboutFileChange(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={isProcessingAboutImg}
                onClick={() => aboutFileInputRef.current?.click()}
                className="py-2 px-4 rounded-xl border border-th-accent/50 text-th-glow hover:bg-th-accent/15 disabled:opacity-60 font-semibold text-xs flex items-center justify-center gap-1.5 transition shrink-0"
              >
                {isProcessingAboutImg ? (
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

            {aboutImageDraft.trim() && (
              <div className="mt-2 flex items-center gap-3 bg-th-bg border border-th-accent/25 rounded-xl p-2.5">
                <img
                  src={aboutImageDraft}
                  alt="Vista previa de Quiénes somos"
                  onError={handleImageError}
                  className="w-20 h-20 rounded-lg object-cover bg-th-card shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-th-glow font-medium truncate">
                    {aboutImageDraft.startsWith('data:')
                      ? 'Foto subida desde tu dispositivo'
                      : 'Vista previa desde URL'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAboutImageDraft('')}
                  className="px-2.5 py-1.5 rounded-lg text-xs text-th-muted hover:text-white hover:bg-th-accent/15 flex items-center gap-1 transition shrink-0"
                  title="Quitar foto"
                >
                  <X className="w-3.5 h-3.5" />
                  Quitar foto
                </button>
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSavingAbout || isProcessingAboutImg}
              className="px-5 py-2 rounded-lg bg-th-accent hover:bg-th-glow disabled:opacity-60 text-th-bg font-bold text-xs tracking-wider uppercase flex items-center gap-1.5 transition"
            >
              {isSavingAbout && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Guardar sección
            </button>
          </div>
        </form>
      </section>

      {/* Consultas y Sugerencias */}
      <section className="bg-th-card border border-th-accent/35 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold tracking-wider uppercase text-white">
              Consultas y Sugerencias
            </h3>
            {pendingInquiriesCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/40 text-[11px] font-bold">
                {pendingInquiriesCount} pendiente
                {pendingInquiriesCount === 1 ? '' : 's'}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => void loadInquiries()}
            disabled={isLoadingInquiries}
            className="text-xs px-3 py-1.5 rounded-lg border border-th-accent/30 text-th-glow hover:bg-th-accent/15 flex items-center gap-1.5 transition"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isLoadingInquiries ? 'animate-spin' : ''}`}
            />
            Actualizar
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {(['ALL', 'PENDING', 'PREGUNTA', 'QUEJA'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setInquiryFilter(tab)}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold border transition ${
                inquiryFilter === tab
                  ? 'bg-th-accent text-th-bg border-th-accent'
                  : 'bg-th-bg text-th-muted border-th-accent/25 hover:text-white'
              }`}
            >
              {tab === 'ALL'
                ? 'Todas'
                : tab === 'PENDING'
                ? 'Pendientes'
                : tab === 'PREGUNTA'
                ? 'Preguntas'
                : 'Sugerencias / Reclamos'}
            </button>
          ))}
        </div>

        {isLoadingInquiries ? (
          <div className="py-8 flex justify-center text-th-accent">
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
        ) : filteredInquiries.length === 0 ? (
          <p className="text-xs text-th-muted/85 text-center py-6">
            No hay consultas en esta vista.
          </p>
        ) : (
          <div className="space-y-3">
            {filteredInquiries.map((item) => (
              <div
                key={item.id}
                className={`bg-th-bg border rounded-xl p-4 space-y-2 ${
                  item.resolved
                    ? 'border-th-accent/15 opacity-75'
                    : 'border-th-accent/35'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-extrabold ${
                        item.type === 'QUEJA'
                          ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40'
                          : 'bg-th-accent/20 text-th-glow border border-th-accent/40'
                      }`}
                    >
                      {item.type === 'QUEJA' ? (
                        <MessageSquareWarning className="w-3 h-3" />
                      ) : (
                        <HelpCircle className="w-3 h-3" />
                      )}
                      {item.type === 'QUEJA' ? 'SUGERENCIA / RECLAMO' : 'PREGUNTA'}
                    </span>
                    <span className="text-xs font-bold text-white">{item.name}</span>
                    {item.contact && (
                      <span className="text-[11px] text-th-accent">• {item.contact}</span>
                    )}
                  </div>
                  <span className="text-[10px] text-th-muted/75">
                    {new Date(item.createdAt).toLocaleString('es-AR')}
                  </span>
                </div>

                <p className="text-xs text-th-ink/90 whitespace-pre-line">
                  {item.message}
                </p>

                <div className="flex items-center justify-between pt-2 border-t border-th-accent/10">
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] ${
                      item.resolved ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    {item.resolved ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Resuelta
                      </>
                    ) : (
                      <>
                        <Clock className="w-3.5 h-3.5" />
                        Pendiente
                      </>
                    )}
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busyInquiryId === item.id}
                      onClick={() => void handleToggleInquiryResolved(item)}
                      className="text-[11px] px-3 py-1 rounded-lg border border-th-accent/30 text-th-glow hover:bg-th-accent/15 disabled:opacity-50 transition"
                    >
                      {item.resolved ? 'Reabrir' : 'Marcar resuelta'}
                    </button>
                    <button
                      type="button"
                      disabled={busyInquiryId === item.id}
                      onClick={() => void handleDeleteInquiry(item.id)}
                      className="p-1.5 rounded-lg text-rose-300 hover:bg-rose-500/15 disabled:opacity-50 transition"
                      title="Eliminar consulta"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Modal Producto */}
      {isProductModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsProductModalOpen(false);
          }}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSaveProduct}
            className="w-full max-w-md bg-th-card border border-th-accent/40 rounded-2xl p-5 space-y-3 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-th-glow">
                {editingProduct ? 'Editar Producto' : 'Nuevo Producto'}
              </h3>
              <button
                type="button"
                onClick={() => setIsProductModalOpen(false)}
                className="text-th-muted hover:text-white"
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
              className="w-full bg-th-bg border border-th-accent/30 rounded-xl px-3 py-2 text-xs text-white"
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
                className="w-full bg-th-bg border border-th-accent/30 rounded-xl px-3 py-2 text-xs text-white"
              />
              <input
                type="number"
                min="1"
                step="any"
                value={prodForm.compareAtPrice}
                onChange={(e) =>
                  setProdForm({ ...prodForm, compareAtPrice: e.target.value })
                }
                placeholder="Precio anterior (opcional)"
                className="w-full bg-th-bg border border-th-accent/30 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={prodForm.artist}
                onChange={(e) => setProdForm({ ...prodForm, artist: e.target.value })}
                className="w-full bg-th-bg border border-th-accent/30 rounded-xl px-3 py-2 text-xs text-white"
              >
                {modalArtistOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <select
                value={prodForm.category}
                onChange={(e) => setProdForm({ ...prodForm, category: e.target.value })}
                className="w-full bg-th-bg border border-th-accent/30 rounded-xl px-3 py-2 text-xs text-white"
              >
                {modalCategoryOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt === 'PRENDAS' ? 'PRENDAS / TOPS' : opt}
                  </option>
                ))}
              </select>
            </div>

            <input
              type="text"
              value={prodForm.sizes}
              onChange={(e) => setProdForm({ ...prodForm, sizes: e.target.value })}
              placeholder="Talles (ej: S, M, L, XL)"
              className="w-full bg-th-bg border border-th-accent/30 rounded-xl px-3 py-2 text-xs text-white"
            />

            <div className="space-y-2">
              <div className="flex gap-2">
                <input
                  type="url"
                  value={prodForm.imageUrl.startsWith('data:image/') ? '' : prodForm.imageUrl}
                  onChange={(e) => setProdForm({ ...prodForm, imageUrl: e.target.value })}
                  placeholder={
                    prodForm.imageUrl.startsWith('data:image/')
                      ? 'Foto subida desde tu dispositivo (o pegá una nueva URL)'
                      : 'URL de la foto principal o subí una'
                  }
                  className="flex-1 bg-th-bg border border-th-accent/30 rounded-xl px-3 py-2 text-xs text-white"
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
                  className="px-3 py-2 rounded-xl border border-th-accent/50 text-th-glow hover:bg-th-accent/15 disabled:opacity-60 font-semibold text-xs flex items-center gap-1.5 transition shrink-0"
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
                <div className="flex items-center justify-between gap-3 bg-th-bg border border-th-accent/25 rounded-xl p-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={prodForm.imageUrl}
                      alt="Vista previa del producto"
                      onError={handleImageError}
                      className="w-14 h-14 rounded-lg object-cover bg-th-card shrink-0"
                    />
                    <span className="text-[11px] text-th-glow truncate">
                      {prodForm.imageUrl.startsWith('data:image/')
                        ? 'Foto principal subida'
                        : 'Foto principal desde URL'}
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

            {/* Fotos adicionales (galería) */}
            <div className="space-y-2 pt-1 border-t border-th-accent/15">
              <span className="block text-[11px] text-th-muted">
                Fotos adicionales (frente/dorso, opcional, máx. 4)
              </span>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={galleryUrlInput}
                  onChange={(e) => setGalleryUrlInput(e.target.value)}
                  placeholder="Pegá URL de foto extra..."
                  className="flex-1 bg-th-bg border border-th-accent/30 rounded-xl px-3 py-1.5 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={handleAddGalleryUrl}
                  disabled={!galleryUrlInput.trim()}
                  className="px-2.5 py-1.5 rounded-xl border border-th-accent/40 text-th-glow text-xs hover:bg-th-accent/15 disabled:opacity-40"
                >
                  + URL
                </button>
                <input
                  ref={galleryFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleGalleryFileChange(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isProcessingGalleryImg || prodForm.galleryUrls.length >= 4}
                  onClick={() => galleryFileInputRef.current?.click()}
                  className="px-2.5 py-1.5 rounded-xl border border-th-accent/40 text-th-glow text-xs hover:bg-th-accent/15 disabled:opacity-40 flex items-center gap-1"
                >
                  {isProcessingGalleryImg ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  Subir
                </button>
              </div>

              {prodForm.galleryUrls.length > 0 && (
                <div className="flex gap-2 flex-wrap">
                  {prodForm.galleryUrls.map((url, idx) => (
                    <div
                      key={`${url.slice(0, 24)}-${idx}`}
                      className="relative w-14 h-14 rounded-lg overflow-hidden border border-th-accent/30"
                    >
                      <img
                        src={url}
                        alt={`Galería ${idx + 1}`}
                        onError={handleImageError}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setProdForm((prev) => ({
                            ...prev,
                            galleryUrls: prev.galleryUrls.filter((_, i) => i !== idx),
                          }))
                        }
                        className="absolute top-0.5 right-0.5 p-0.5 rounded-full bg-black/75 text-white hover:bg-rose-500"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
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
              className="w-full bg-th-bg border border-th-accent/30 rounded-xl px-3 py-2 text-xs text-white"
            />

            <label className="flex items-center gap-2 text-xs text-th-glow cursor-pointer select-none">
              <input
                type="checkbox"
                checked={prodForm.isNew}
                onChange={(e) => setProdForm({ ...prodForm, isNew: e.target.checked })}
                className="rounded border-th-accent/40 bg-th-bg text-th-accent focus:ring-th-accent"
              />
              Mostrar etiqueta "¡NUEVO!" en el catálogo
            </label>

            <button
              type="submit"
              disabled={
                isSavingProduct ||
                isProcessingProductImg ||
                isProcessingGalleryImg
              }
              className="w-full py-2.5 rounded-xl bg-th-accent hover:bg-th-glow disabled:opacity-60 text-th-bg font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition"
            >
              {isSavingProduct && <Loader2 className="w-4 h-4 animate-spin" />}
              Guardar Producto
            </button>
          </form>
        </div>
      )}

      {/* Modal Confirmar Eliminación */}
      {confirmDeleteProduct && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmDeleteProduct(null);
          }}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm bg-th-card border border-rose-500/40 rounded-2xl p-5 space-y-4">
            <h3 className="font-bold text-base text-white">Eliminar producto</h3>
            <p className="text-xs text-th-muted">
              ¿Seguro que querés eliminar{' '}
              <strong className="text-white">{confirmDeleteProduct.name}</strong>? Esta
              acción no se puede deshacer.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteProduct(null)}
                className="px-4 py-2 rounded-lg border border-th-accent/30 text-xs text-th-glow hover:bg-th-accent/10"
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
    </main>
  );
}
