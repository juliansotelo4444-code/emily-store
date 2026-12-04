import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Ruler, ShoppingBag, X } from 'lucide-react';
import { Product } from '../types/store';
import { handleImageError } from '../utils/imageFallback';

interface ProductDetailModalProps {
  product: Product | null;
  sizeGuide?: string | null;
  onClose: () => void;
  onAddToCart: (product: Product, size: string) => void;
}

export function ProductDetailModal({
  product,
  sizeGuide,
  onClose,
  onAddToCart,
}: ProductDetailModalProps) {
  const [activePhotoIndex, setActivePhotoIndex] = useState<number>(0);
  const [selectedSize, setSelectedSize] = useState<string>('Único');
  const [isSizeGuideOpen, setIsSizeGuideOpen] = useState<boolean>(false);

  const photos = useMemo(() => {
    if (!product) return [];
    const list = [product.imageUrl, ...(product.galleryUrls ?? [])].filter(Boolean);
    return Array.from(new Set(list));
  }, [product]);

  useEffect(() => {
    if (!product) return;
    setActivePhotoIndex(0);
    setSelectedSize(product.sizes[0] || 'Único');
    setIsSizeGuideOpen(false);
  }, [product]);

  if (!product) return null;

  const hasDiscount =
    typeof product.compareAtPrice === 'number' &&
    product.compareAtPrice > product.price;
  const discountPercent = hasDiscount
    ? Math.round(
        ((product.compareAtPrice! - product.price) / product.compareAtPrice!) *
          100
      )
    : 0;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={product.name}
        className="w-full max-w-2xl glass-card border border-th-accent/45 rounded-t-3xl sm:rounded-2xl overflow-hidden max-h-[90dvh] flex flex-col shadow-[0_24px_60px_rgba(0,0,0,0.65)] animate-sheet-up sm:animate-modal-in"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-th-accent/20 shrink-0">
          <div className="flex items-center gap-2 text-[11px] font-bold tracking-wider uppercase text-th-glow">
            <span>{product.artist}</span>
            <span className="text-th-muted/75">•</span>
            <span>{product.category}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-th-accent/15 text-th-glow"
            aria-label="Cerrar detalle del producto"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto flex-1 grid sm:grid-cols-2 gap-5 sm:gap-6">
          <div className="space-y-2.5">
            <div className="relative aspect-square rounded-xl overflow-hidden bg-th-bg border border-th-accent/25">
              <img
                src={photos[activePhotoIndex] || product.imageUrl}
                alt={product.name}
                onError={handleImageError}
                className="w-full h-full object-cover"
              />
              {product.isNew && (
                <span className="absolute top-2.5 left-2.5 bg-th-glow text-th-bg text-[10px] font-extrabold px-2 py-0.5 rounded">
                  ¡NUEVO!
                </span>
              )}
              {hasDiscount && discountPercent > 0 && (
                <span className="absolute top-2.5 right-2.5 bg-emerald-400 text-th-bg text-[10px] font-extrabold px-2 py-0.5 rounded">
                  -{discountPercent}% OFF
                </span>
              )}
            </div>

            {photos.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {photos.map((photo, idx) => (
                  <button
                    key={`${photo.slice(0, 32)}-${idx}`}
                    type="button"
                    onClick={() => setActivePhotoIndex(idx)}
                    className={`w-14 h-14 rounded-lg overflow-hidden border-2 shrink-0 transition ${
                      idx === activePhotoIndex
                        ? 'border-th-accent'
                        : 'border-transparent opacity-65 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={photo}
                      alt={`${product.name} vista ${idx + 1}`}
                      onError={handleImageError}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <h3 className="font-serif text-xl font-bold text-white leading-snug">
                {product.name}
              </h3>

              <div className="flex items-baseline gap-2.5">
                <span className="text-2xl font-extrabold text-th-glow">
                  ${product.price.toLocaleString('es-AR')}
                </span>
                {hasDiscount && (
                  <span className="text-sm text-th-muted/75 line-through">
                    ${product.compareAtPrice!.toLocaleString('es-AR')}
                  </span>
                )}
              </div>

              {product.observations && (
                <p className="text-xs text-th-muted whitespace-pre-line leading-relaxed bg-th-bg border border-th-accent/20 rounded-xl p-3">
                  {product.observations}
                </p>
              )}

              <div className="space-y-2">
                <span className="block text-xs font-semibold text-th-glow">
                  Seleccioná tu talle:
                </span>
                <div className="flex flex-wrap gap-2">
                  {(product.sizes.length > 0 ? product.sizes : ['Único']).map(
                    (size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setSelectedSize(size)}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border transition ${
                          selectedSize === size
                            ? 'bg-th-accent text-th-bg border-th-accent'
                            : 'bg-th-bg text-th-glow border-th-accent/30 hover:border-th-accent'
                        }`}
                      >
                        {size}
                      </button>
                    )
                  )}
                </div>
              </div>

              {sizeGuide && sizeGuide.trim() && (
                <div className="border border-th-accent/25 rounded-xl overflow-hidden bg-th-bg">
                  <button
                    type="button"
                    onClick={() => setIsSizeGuideOpen((prev) => !prev)}
                    className="w-full px-3 py-2 flex items-center justify-between text-xs font-semibold text-th-glow hover:bg-th-accent/10 transition"
                  >
                    <span className="flex items-center gap-1.5">
                      <Ruler className="w-3.5 h-3.5 text-th-accent" />
                      Guía de talles
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 transition-transform ${
                        isSizeGuideOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isSizeGuideOpen && (
                    <div className="px-3 pb-3 pt-1 text-[11px] text-th-muted whitespace-pre-line border-t border-th-accent/15">
                      {sizeGuide}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="p-4 sm:p-5 border-t border-th-accent/15 bg-th-card/95 pb-safe shrink-0">
          <button
            type="button"
            onClick={() => {
              onAddToCart(product, selectedSize);
              onClose();
            }}
            className="w-full py-3.5 sm:py-3 rounded-xl btn-shimmer text-th-bg font-extrabold text-xs tracking-wider uppercase flex items-center justify-center gap-2 shadow-[0_0_24px_rgb(var(--th-accent)/0.45)] active:scale-[0.98] transition"
          >
            <ShoppingBag className="w-4 h-4" />
            Añadir al carrito ({selectedSize})
          </button>
        </div>
      </div>
    </div>
  );
}
