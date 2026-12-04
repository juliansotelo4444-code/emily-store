import React from 'react';
import { ShoppingBag } from 'lucide-react';
import { Product } from '../types/store';
import { handleImageError } from '../utils/imageFallback';

interface ProductCardProps {
  product: Product;
  onAddToCart: (product: Product, size?: string) => void;
  onSelectProduct: (product: Product) => void;
}

export const ProductCard = React.memo(function ProductCard({
  product,
  onAddToCart,
  onSelectProduct,
}: ProductCardProps) {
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
    <article className="h-full glass-card border border-th-accent/30 rounded-2xl p-2.5 sm:p-3 flex flex-col justify-between sm:hover:-translate-y-1.5 hover:border-th-accent/75 hover:shadow-[0_14px_30px_rgb(var(--th-accent)/0.2)] transition duration-300 group">
      <div>
        <button
          type="button"
          onClick={() => onSelectProduct(product)}
          className="relative w-full aspect-square rounded-xl overflow-hidden bg-th-bg mb-3 block text-left"
        >
          <img
            src={product.imageUrl}
            alt={product.name}
            loading="lazy"
            decoding="async"
            onError={handleImageError}
            className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
          />
          <span className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center opacity-0 group-hover:opacity-100 transition duration-300">
            <span className="px-2.5 py-0.5 rounded-full bg-th-bg/80 backdrop-blur-md border border-th-glow/40 text-[10px] font-semibold text-th-glow">
              Ver detalle
            </span>
          </span>
          {product.isNew && (
            <span className="absolute top-2 left-2 bg-th-glow text-th-bg text-[10px] font-extrabold px-2 py-0.5 rounded shadow">
              ¡NUEVO!
            </span>
          )}
          {hasDiscount && discountPercent > 0 && (
            <span className="absolute top-2 right-2 bg-emerald-400 text-th-bg text-[10px] font-extrabold px-2 py-0.5 rounded shadow">
              -{discountPercent}%
            </span>
          )}
          <span className="absolute bottom-2 right-2 bg-th-bg/80 backdrop-blur-sm text-th-glow text-[10px] px-2 py-0.5 rounded border border-th-accent/30 group-hover:opacity-0 transition">
            {product.artist}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectProduct(product)}
          className="text-left w-full"
        >
          <h3 className="text-sm font-semibold text-white line-clamp-2 hover:text-th-glow transition">
            {product.name}
          </h3>
        </button>
        {product.observations && (
          <p className="text-[11px] text-th-muted/85 mt-1 line-clamp-2 min-h-[2rem]">
            {product.observations}
          </p>
        )}
      </div>

      <div className="mt-3 pt-2 border-t border-th-accent/10">
        <div className="flex items-baseline gap-2 mb-2.5">
          <span className="text-base font-extrabold text-th-glow">
            ${product.price.toLocaleString('es-AR')}
          </span>
          {hasDiscount && (
            <span className="text-xs text-th-muted/75 line-through">
              ${product.compareAtPrice!.toLocaleString('es-AR')}
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-1 sm:gap-1.5 mb-2.5">
          {product.sizes.map((size) => (
            <button
              key={size}
              onClick={() => onAddToCart(product, size)}
              className="min-w-[1.9rem] px-2 py-1.5 text-[10px] font-semibold rounded-md bg-th-chip hover:bg-th-accent hover:text-th-bg text-th-glow border border-th-accent/25 active:scale-95 transition"
              title={`Agregar talle ${size}`}
            >
              {size}
            </button>
          ))}
        </div>

        <button
          onClick={() => onAddToCart(product)}
          className="w-full py-2 rounded-xl btn-shimmer text-th-bg font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-[0_0_16px_rgb(var(--th-accent)/0.35)] active:scale-[0.98] transition"
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          Añadir al carrito
        </button>
      </div>
    </article>
  );
});
