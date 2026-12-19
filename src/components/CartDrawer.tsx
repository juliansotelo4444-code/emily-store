import React, { useState } from 'react';
import {
  Banknote,
  CreditCard,
  Landmark,
  Loader2,
  Minus,
  Plus,
  Send,
  ShoppingBag,
  Tag,
  Truck,
  Wallet,
  X,
} from 'lucide-react';
import { CartItem, ValidatedCoupon } from '../types/store';
import { handleImageError } from '../utils/imageFallback';

interface CartDrawerProps {
  isOpen: boolean;
  cart: CartItem[];
  postalCode: string;
  shippingCost: number | null;
  subtotal: number;
  discountAmount: number;
  freeShippingThreshold: number;
  hasActiveCoupons: boolean;
  appliedCoupon: ValidatedCoupon | null;
  isValidatingCoupon: boolean;
  customerName: string;
  paymentMethod: string;
  onClose: () => void;
  onUpdateQty: (productId: string, size: string, delta: number) => void;
  onPostalCodeChange: (value: string) => void;
  onCalculateShipping: () => void;
  onApplyCoupon: (code: string) => Promise<void>;
  onRemoveCoupon: () => void;
  onCustomerNameChange: (value: string) => void;
  onPaymentMethodChange: (value: string) => void;
  onCheckoutWhatsApp: () => void;
}

export function CartDrawer({
  isOpen,
  cart,
  postalCode,
  shippingCost,
  subtotal,
  discountAmount,
  freeShippingThreshold,
  hasActiveCoupons,
  appliedCoupon,
  isValidatingCoupon,
  customerName,
  paymentMethod,
  onClose,
  onUpdateQty,
  onPostalCodeChange,
  onCalculateShipping,
  onApplyCoupon,
  onRemoveCoupon,
  onCustomerNameChange,
  onPaymentMethodChange,
  onCheckoutWhatsApp,
}: CartDrawerProps) {
  const [couponInput, setCouponInput] = useState<string>('');

  if (!isOpen) return null;

  const finalTotal = Math.max(0, subtotal - discountAmount) + (shippingCost ?? 0);

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex justify-end"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Mi carrito"
        className="w-full max-w-md bg-th-bg/95 backdrop-blur-xl border-l border-th-accent/35 h-[100dvh] flex flex-col justify-between p-5 pb-safe overflow-y-auto shadow-[-12px_0_40px_rgba(0,0,0,0.6)] animate-slide-in-right"
      >
        <div>
          <div className="flex items-center justify-between pb-4 border-b border-th-accent/20">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-th-accent/15 border border-th-accent/35 text-th-glow">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <h2 className="font-serif text-xl font-bold text-th-glow tracking-wider">
                MI CARRITO
              </h2>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-full hover:bg-th-accent/15 text-th-glow"
              aria-label="Cerrar carrito"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {cart.length === 0 ? (
            <div className="py-16 px-4 text-center flex flex-col items-center space-y-3">
              <div className="w-14 h-14 rounded-full bg-th-card border border-th-accent/30 flex items-center justify-center text-th-accent shadow-[0_0_24px_rgb(var(--th-accent)/0.2)]">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-white">
                  Tu carrito está vacío
                </p>
                <p className="text-xs text-th-muted max-w-[230px]">
                  Elegí tus prendas favoritas y coordiná tu compra en segundos.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="mt-2 px-5 py-2.5 rounded-xl btn-shimmer text-th-bg font-extrabold text-xs uppercase tracking-wider shadow-[0_0_16px_rgb(var(--th-accent)/0.3)] active:scale-[0.98] transition"
              >
                Explorar productos
              </button>
            </div>
          ) : (
            <div className="space-y-3 my-4">
              {cart.map((item) => (
                <div
                  key={`${item.product.id}-${item.selectedSize}`}
                  className="bg-th-card border border-th-accent/25 rounded-xl p-3 flex items-center justify-between gap-3"
                >
                  <img
                    src={item.product.imageUrl}
                    alt={item.product.name}
                    loading="lazy"
                    decoding="async"
                    onError={handleImageError}
                    className="w-16 h-16 rounded-lg object-cover"
                  />
                  <div className="flex-1">
                    <h4 className="text-sm font-semibold text-white">
                      {item.product.name}
                    </h4>
                    <p className="text-xs text-th-muted">
                      Talle:{' '}
                      <strong className="text-th-glow">
                        {item.selectedSize}
                      </strong>
                    </p>
                    <div className="flex items-center gap-2 mt-2">
                      <button
                        onClick={() =>
                          onUpdateQty(item.product.id, item.selectedSize, -1)
                        }
                        className="w-8 h-8 rounded-lg bg-th-chip flex items-center justify-center text-xs active:scale-95 transition"
                        aria-label="Restar cantidad"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-xs font-bold w-5 text-center">
                        {item.quantity}
                      </span>
                      <button
                        onClick={() =>
                          onUpdateQty(item.product.id, item.selectedSize, 1)
                        }
                        className="w-8 h-8 rounded-lg bg-th-chip flex items-center justify-center text-xs active:scale-95 transition"
                        aria-label="Sumar cantidad"
                      >
                        <Plus className="w-3.5 h-3.5" />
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
          <div className="space-y-4 pt-4 border-t border-th-accent/20">
            <div className="bg-th-card border border-th-accent/25 rounded-xl p-3 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-th-glow">
                <Truck className="w-4 h-4 text-th-accent" />
                Calcular Envío
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={postalCode}
                  onChange={(e) => onPostalCodeChange(e.target.value)}
                  placeholder="Ingresá tu código postal"
                  className="flex-1 bg-th-bg border border-th-accent/30 rounded-lg px-3 py-1.5 text-xs text-white"
                />
                <button
                  onClick={onCalculateShipping}
                  className="px-3 py-1.5 rounded-lg border border-th-accent text-th-glow text-xs font-semibold hover:bg-th-accent/15"
                >
                  CALCULAR
                </button>
              </div>
              {freeShippingThreshold > 0 && subtotal < freeShippingThreshold && (
                <p className="text-[11px] text-th-muted/85">
                  Te faltan $
                  {(freeShippingThreshold - subtotal).toLocaleString('es-AR')}{' '}
                  para envío gratis.
                </p>
              )}
            </div>

            {(hasActiveCoupons || appliedCoupon) && (
              <div className="bg-th-card border border-th-accent/25 rounded-xl p-3 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-th-glow">
                  <Tag className="w-4 h-4 text-th-accent" />
                  Cupón de descuento
                </div>
                {appliedCoupon ? (
                  <div className="flex items-center justify-between bg-th-bg border border-emerald-500/40 rounded-lg px-3 py-2 text-xs">
                    <span className="text-emerald-300 font-semibold">
                      {appliedCoupon.code} ({appliedCoupon.discountPercent}% OFF)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onRemoveCoupon();
                        setCouponInput('');
                      }}
                      className="text-[11px] text-rose-300 hover:text-rose-200"
                    >
                      Quitar
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="Ingresá tu código"
                      className="flex-1 bg-th-bg border border-th-accent/30 rounded-lg px-3 py-1.5 text-xs text-white uppercase"
                    />
                    <button
                      type="button"
                      disabled={isValidatingCoupon || !couponInput.trim()}
                      onClick={() => void onApplyCoupon(couponInput)}
                      className="px-3 py-1.5 rounded-lg border border-th-accent text-th-glow text-xs font-semibold hover:bg-th-accent/15 disabled:opacity-50 flex items-center gap-1"
                    >
                      {isValidatingCoupon && (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      )}
                      APLICAR
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-2">
              <input
                type="text"
                value={customerName}
                onChange={(e) => onCustomerNameChange(e.target.value)}
                placeholder="Tu nombre y apellido"
                className="w-full bg-th-card border border-th-accent/25 rounded-lg px-3 py-2 text-xs text-white"
              />
              <div className="space-y-1.5">
                <span className="block text-[11px] font-semibold text-th-glow">
                  Elegí tu medio de pago:
                </span>
                <div
                  role="radiogroup"
                  aria-label="Medio de pago"
                  className="grid grid-cols-2 gap-2"
                >
                  {[
                    {
                      value: 'Mercado Pago',
                      label: 'Mercado Pago',
                      Icon: Wallet,
                    },
                    {
                      value: 'Transferencia bancaria',
                      label: 'Transferencia',
                      Icon: Landmark,
                    },
                    {
                      value: 'Tarjeta (Débito / Crédito)',
                      label: 'Tarjetas',
                      Icon: CreditCard,
                    },
                    {
                      value: 'Efectivo al retirar (Merlo)',
                      label: 'Efectivo (Merlo)',
                      Icon: Banknote,
                    },
                  ].map(({ value, label, Icon }) => {
                    const isSelected = paymentMethod === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => onPaymentMethodChange(value)}
                        className={`px-3 py-2.5 rounded-xl border text-left text-[11px] font-semibold flex items-center gap-2 active:scale-[0.98] transition ${
                          isSelected
                            ? 'bg-th-accent/15 border-th-accent text-white shadow-[0_0_14px_rgb(var(--th-accent)/0.22)]'
                            : 'bg-th-card border-th-accent/25 text-th-muted hover:border-th-accent/50 hover:text-white'
                        }`}
                      >
                        <Icon
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isSelected ? 'text-th-glow' : 'text-th-accent/80'
                          }`}
                        />
                        <span className="leading-tight">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="bg-th-card border border-th-accent/40 rounded-xl p-4 space-y-2">
              <div className="flex justify-between text-xs text-th-muted">
                <span>Subtotal:</span>
                <span>${subtotal.toLocaleString('es-AR')}</span>
              </div>
              {discountAmount > 0 && appliedCoupon && (
                <div className="flex justify-between text-xs text-emerald-300">
                  <span>Descuento ({appliedCoupon.code}):</span>
                  <span>-${discountAmount.toLocaleString('es-AR')}</span>
                </div>
              )}
              <div className="flex justify-between text-xs text-th-muted">
                <span>Envío:</span>
                <span>
                  {shippingCost === null
                    ? 'A calcular'
                    : shippingCost === 0
                    ? 'GRATIS'
                    : `$${shippingCost.toLocaleString('es-AR')}`}
                </span>
              </div>
              <div className="flex justify-between text-base font-bold text-white pt-2 border-t border-th-accent/20">
                <span>Total:</span>
                <span>${finalTotal.toLocaleString('es-AR')}</span>
              </div>

              <button
                onClick={onCheckoutWhatsApp}
                className="w-full mt-2 py-3 rounded-xl btn-shimmer text-th-bg font-extrabold text-xs tracking-wider uppercase flex items-center justify-center gap-2 shadow-[0_0_24px_rgb(var(--th-accent)/0.45)] transition"
              >
                <Send className="w-4 h-4" />
                INICIAR COMPRA POR WHATSAPP
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
