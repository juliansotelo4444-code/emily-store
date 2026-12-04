import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  HelpCircle,
  Loader2,
  Palette,
  Plus,
  Receipt,
  RefreshCw,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import {
  createCoupon,
  createFaq,
  deleteCoupon,
  deleteCustomOrder,
  deleteFaq,
  deleteOrder,
  fetchCoupons,
  fetchCustomOrders,
  fetchFaqs,
  fetchOrders,
  updateCoupon,
  updateCustomOrderStatus,
  updateOrderStatus,
} from '../api/storeApi';
import {
  Coupon,
  CustomOrder,
  CustomOrderStatus,
  FaqItem,
  Order,
  OrderStatus,
} from '../types/store';
import { handleImageError } from '../utils/imageFallback';

interface AdminExtraSectionsProps {
  adminPin: string;
  onFaqsChange: (faqs: FaqItem[]) => void;
  onHasActiveCouponsChange: (hasActive: boolean) => void;
  onToast: (message: string, type?: 'success' | 'error') => void;
  onApiError: (err: unknown, fallbackMessage: string) => void;
}

export function AdminExtraSections({
  adminPin,
  onFaqsChange,
  onHasActiveCouponsChange,
  onToast,
  onApiError,
}: AdminExtraSectionsProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState<boolean>(true);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);

  const [customOrders, setCustomOrders] = useState<CustomOrder[]>([]);
  const [isLoadingCustomOrders, setIsLoadingCustomOrders] = useState<boolean>(true);
  const [busyCustomOrderId, setBusyCustomOrderId] = useState<string | null>(null);
  const [previewRefImage, setPreviewRefImage] = useState<string | null>(null);

  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [isLoadingCoupons, setIsLoadingCoupons] = useState<boolean>(true);
  const [couponCodeInput, setCouponCodeInput] = useState<string>('');
  const [couponDiscountInput, setCouponDiscountInput] = useState<string>('');
  const [isCreatingCoupon, setIsCreatingCoupon] = useState<boolean>(false);
  const [busyCouponId, setBusyCouponId] = useState<string | null>(null);

  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [isLoadingFaqs, setIsLoadingFaqs] = useState<boolean>(true);
  const [faqQuestionInput, setFaqQuestionInput] = useState<string>('');
  const [faqAnswerInput, setFaqAnswerInput] = useState<string>('');
  const [isCreatingFaq, setIsCreatingFaq] = useState<boolean>(false);
  const [busyFaqId, setBusyFaqId] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    setIsLoadingOrders(true);
    try {
      const list = await fetchOrders(adminPin);
      setOrders(list);
    } catch (err) {
      onApiError(err, 'No se pudo cargar el historial de pedidos.');
    } finally {
      setIsLoadingOrders(false);
    }
  }, [adminPin, onApiError]);

  const loadCustomOrders = useCallback(async () => {
    setIsLoadingCustomOrders(true);
    try {
      const list = await fetchCustomOrders(adminPin);
      setCustomOrders(list);
    } catch (err) {
      onApiError(err, 'No se pudieron cargar los pedidos personalizados.');
    } finally {
      setIsLoadingCustomOrders(false);
    }
  }, [adminPin, onApiError]);

  const loadCoupons = useCallback(async () => {
    setIsLoadingCoupons(true);
    try {
      const list = await fetchCoupons(adminPin);
      setCoupons(list);
      onHasActiveCouponsChange(list.some((c) => c.active));
    } catch (err) {
      onApiError(err, 'No se pudieron cargar los cupones.');
    } finally {
      setIsLoadingCoupons(false);
    }
  }, [adminPin, onApiError, onHasActiveCouponsChange]);

  const loadFaqs = useCallback(async () => {
    setIsLoadingFaqs(true);
    try {
      const list = await fetchFaqs(adminPin);
      setFaqs(list);
      onFaqsChange(list);
    } catch (err) {
      onApiError(err, 'No se pudieron cargar las preguntas frecuentes.');
    } finally {
      setIsLoadingFaqs(false);
    }
  }, [adminPin, onApiError, onFaqsChange]);

  useEffect(() => {
    void loadOrders();
    void loadCustomOrders();
    void loadCoupons();
    void loadFaqs();
  }, [loadOrders, loadCustomOrders, loadCoupons, loadFaqs]);

  const orderSummary = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== 'CANCELADO');
    const pendingCount = orders.filter((o) => o.status === 'PENDIENTE').length;
    const totalAmount = activeOrders.reduce((acc, o) => acc + o.total, 0);
    return {
      totalCount: orders.length,
      pendingCount,
      totalAmount,
    };
  }, [orders]);

  const handleOrderStatusChange = async (id: string, status: OrderStatus) => {
    setBusyOrderId(id);
    try {
      const updated = await updateOrderStatus(adminPin, id, status);
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      onToast('Estado del pedido actualizado.');
    } catch (err) {
      onApiError(err, 'No se pudo actualizar el estado del pedido.');
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleDeleteOrder = async (id: string) => {
    setBusyOrderId(id);
    try {
      await deleteOrder(adminPin, id);
      setOrders((prev) => prev.filter((o) => o.id !== id));
      onToast('Pedido eliminado.');
    } catch (err) {
      onApiError(err, 'No se pudo eliminar el pedido.');
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleCustomOrderStatusChange = async (
    id: string,
    status: CustomOrderStatus
  ) => {
    setBusyCustomOrderId(id);
    try {
      const updated = await updateCustomOrderStatus(adminPin, id, status);
      setCustomOrders((prev) =>
        prev.map((o) => (o.id === updated.id ? updated : o))
      );
      onToast('Estado de diseño actualizado.');
    } catch (err) {
      onApiError(err, 'No se pudo actualizar el pedido personalizado.');
    } finally {
      setBusyCustomOrderId(null);
    }
  };

  const handleDeleteCustomOrder = async (id: string) => {
    setBusyCustomOrderId(id);
    try {
      await deleteCustomOrder(adminPin, id);
      setCustomOrders((prev) => prev.filter((o) => o.id !== id));
      onToast('Solicitud eliminada.');
    } catch (err) {
      onApiError(err, 'No se pudo eliminar la solicitud.');
    } finally {
      setBusyCustomOrderId(null);
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = couponCodeInput.trim().toUpperCase();
    const discountPercent = Number(couponDiscountInput);
    if (!code) return;
    if (
      !Number.isInteger(discountPercent) ||
      discountPercent < 1 ||
      discountPercent > 99
    ) {
      onToast('Ingresá un porcentaje entero entre 1 y 99.', 'error');
      return;
    }

    setIsCreatingCoupon(true);
    try {
      const created = await createCoupon(adminPin, {
        code,
        discountPercent,
        active: true,
      });
      const next = [created, ...coupons];
      setCoupons(next);
      onHasActiveCouponsChange(next.some((c) => c.active));
      setCouponCodeInput('');
      setCouponDiscountInput('');
      onToast(`Cupón ${created.code} creado.`);
    } catch (err) {
      onApiError(err, 'No se pudo crear el cupón.');
    } finally {
      setIsCreatingCoupon(false);
    }
  };

  const handleToggleCouponActive = async (coupon: Coupon) => {
    setBusyCouponId(coupon.id);
    try {
      const updated = await updateCoupon(adminPin, coupon.id, {
        active: !coupon.active,
      });
      const next = coupons.map((c) => (c.id === updated.id ? updated : c));
      setCoupons(next);
      onHasActiveCouponsChange(next.some((c) => c.active));
      onToast(updated.active ? 'Cupón activado.' : 'Cupón pausado.');
    } catch (err) {
      onApiError(err, 'No se pudo actualizar el cupón.');
    } finally {
      setBusyCouponId(null);
    }
  };

  const handleDeleteCoupon = async (id: string) => {
    setBusyCouponId(id);
    try {
      await deleteCoupon(adminPin, id);
      const next = coupons.filter((c) => c.id !== id);
      setCoupons(next);
      onHasActiveCouponsChange(next.some((c) => c.active));
      onToast('Cupón eliminado.');
    } catch (err) {
      onApiError(err, 'No se pudo eliminar el cupón.');
    } finally {
      setBusyCouponId(null);
    }
  };

  const handleCreateFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    const question = faqQuestionInput.trim();
    const answer = faqAnswerInput.trim();
    if (question.length < 3 || answer.length < 3) {
      onToast('Completá la pregunta y su respuesta.', 'error');
      return;
    }

    setIsCreatingFaq(true);
    try {
      const created = await createFaq(adminPin, { question, answer });
      const next = [...faqs, created];
      setFaqs(next);
      onFaqsChange(next);
      setFaqQuestionInput('');
      setFaqAnswerInput('');
      onToast('Pregunta frecuente agregada.');
    } catch (err) {
      onApiError(err, 'No se pudo guardar la pregunta frecuente.');
    } finally {
      setIsCreatingFaq(false);
    }
  };

  const handleDeleteFaq = async (id: string) => {
    setBusyFaqId(id);
    try {
      await deleteFaq(adminPin, id);
      const next = faqs.filter((f) => f.id !== id);
      setFaqs(next);
      onFaqsChange(next);
      onToast('Pregunta frecuente eliminada.');
    } catch (err) {
      onApiError(err, 'No se pudo eliminar la pregunta frecuente.');
    } finally {
      setBusyFaqId(null);
    }
  };

  return (
    <>
      {/* Historial de Pedidos */}
      <section className="bg-th-card border border-th-accent/35 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-th-accent" />
            <h3 className="text-sm font-bold tracking-wider uppercase text-white">
              Historial de Pedidos
            </h3>
            {orderSummary.pendingCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/40 text-[11px] font-bold">
                {orderSummary.pendingCount} pendiente
                {orderSummary.pendingCount === 1 ? '' : 's'}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => void loadOrders()}
            disabled={isLoadingOrders}
            className="text-xs px-3 py-1.5 rounded-lg border border-th-accent/30 text-th-glow hover:bg-th-accent/15 flex items-center gap-1.5 transition"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isLoadingOrders ? 'animate-spin' : ''}`}
            />
            Actualizar
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="bg-th-bg border border-th-accent/20 rounded-xl p-3">
            <span className="text-th-muted/85 block">Pedidos registrados</span>
            <strong className="text-base text-white">
              {orderSummary.totalCount}
            </strong>
          </div>
          <div className="bg-th-bg border border-th-accent/20 rounded-xl p-3">
            <span className="text-th-muted/85 block">Total (no cancelados)</span>
            <strong className="text-base text-th-glow">
              ${orderSummary.totalAmount.toLocaleString('es-AR')}
            </strong>
          </div>
        </div>

        {isLoadingOrders ? (
          <div className="py-6 flex justify-center text-th-accent">
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
        ) : orders.length === 0 ? (
          <p className="text-xs text-th-muted/85 text-center py-5">
            Todavía no hay pedidos registrados.
          </p>
        ) : (
          <div className="space-y-3">
            {orders.map((order) => (
              <div
                key={order.id}
                className="bg-th-bg border border-th-accent/25 rounded-xl p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-white">
                      {order.customerName}
                    </span>
                    <span className="text-[11px] text-th-muted/85 ml-2">
                      • {order.paymentMethod}
                      {order.postalCode ? ` • CP ${order.postalCode}` : ''}
                    </span>
                  </div>
                  <span className="text-[10px] text-th-muted/75">
                    {new Date(order.createdAt).toLocaleString('es-AR')}
                  </span>
                </div>

                <ul className="text-xs text-th-ink/90 space-y-1 pl-2 border-l border-th-accent/30">
                  {order.items.map((item, idx) => (
                    <li key={`${item.productId}-${idx}`}>
                      {item.quantity}x {item.name} ({item.size}) — $
                      {(item.unitPrice * item.quantity).toLocaleString('es-AR')}
                    </li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-th-accent/10 text-xs">
                  <div className="text-th-muted">
                    Total:{' '}
                    <strong className="text-white">
                      ${order.total.toLocaleString('es-AR')}
                    </strong>
                    {order.couponCode && (
                      <span className="ml-2 text-emerald-400">
                        (Cupón {order.couponCode}: -$
                        {order.discountAmount.toLocaleString('es-AR')})
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={order.status}
                      disabled={busyOrderId === order.id}
                      onChange={(e) =>
                        void handleOrderStatusChange(
                          order.id,
                          e.target.value as OrderStatus
                        )
                      }
                      className="bg-th-card border border-th-accent/30 rounded-lg px-2.5 py-1 text-[11px] text-white"
                    >
                      <option value="PENDIENTE">PENDIENTE</option>
                      <option value="PAGADO">PAGADO</option>
                      <option value="ENVIADO">ENVIADO</option>
                      <option value="CANCELADO">CANCELADO</option>
                    </select>
                    <button
                      type="button"
                      disabled={busyOrderId === order.id}
                      onClick={() => void handleDeleteOrder(order.id)}
                      className="p-1.5 rounded-lg text-rose-300 hover:bg-rose-500/15 disabled:opacity-50 transition"
                      title="Eliminar pedido"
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

      {/* Pedidos Personalizados */}
      <section className="bg-th-card border border-th-accent/35 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-th-accent" />
            <h3 className="text-sm font-bold tracking-wider uppercase text-white">
              Diseños Personalizados ({customOrders.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={() => void loadCustomOrders()}
            disabled={isLoadingCustomOrders}
            className="text-xs px-3 py-1.5 rounded-lg border border-th-accent/30 text-th-glow hover:bg-th-accent/15 flex items-center gap-1.5 transition"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${
                isLoadingCustomOrders ? 'animate-spin' : ''
              }`}
            />
            Actualizar
          </button>
        </div>

        {isLoadingCustomOrders ? (
          <div className="py-6 flex justify-center text-th-accent">
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
        ) : customOrders.length === 0 ? (
          <p className="text-xs text-th-muted/85 text-center py-5">
            Todavía no hay solicitudes de diseños personalizados.
          </p>
        ) : (
          <div className="space-y-3">
            {customOrders.map((reqItem) => (
              <div
                key={reqItem.id}
                className="bg-th-bg border border-th-accent/25 rounded-xl p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs">
                    <strong className="text-white">{reqItem.customerName}</strong>
                    {reqItem.contact && (
                      <span className="text-th-accent ml-2">
                        • {reqItem.contact}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-th-muted/75">
                    {new Date(reqItem.createdAt).toLocaleString('es-AR')}
                  </span>
                </div>

                <div className="flex items-start gap-3">
                  {reqItem.referenceImageUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewRefImage(reqItem.referenceImageUrl || null)
                      }
                      className="w-16 h-16 rounded-lg overflow-hidden border border-th-accent/30 shrink-0 hover:opacity-85 transition"
                      title="Ver referencia"
                    >
                      <img
                        src={reqItem.referenceImageUrl}
                        alt="Referencia"
                        onError={handleImageError}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  )}
                  <div className="space-y-1 text-xs">
                    <p className="text-th-glow font-semibold">
                      {reqItem.garmentType} • Talle {reqItem.size}
                      {reqItem.color ? ` • Color: ${reqItem.color}` : ''}
                    </p>
                    <p className="text-th-ink/90 whitespace-pre-line">
                      {reqItem.idea}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-th-accent/10">
                  <select
                    value={reqItem.status}
                    disabled={busyCustomOrderId === reqItem.id}
                    onChange={(e) =>
                      void handleCustomOrderStatusChange(
                        reqItem.id,
                        e.target.value as CustomOrderStatus
                      )
                    }
                    className="bg-th-card border border-th-accent/30 rounded-lg px-2.5 py-1 text-[11px] text-white"
                  >
                    <option value="PENDIENTE">PENDIENTE</option>
                    <option value="EN_PROCESO">EN PROCESO</option>
                    <option value="COMPLETADO">COMPLETADO</option>
                  </select>
                  <button
                    type="button"
                    disabled={busyCustomOrderId === reqItem.id}
                    onClick={() => void handleDeleteCustomOrder(reqItem.id)}
                    className="p-1.5 rounded-lg text-rose-300 hover:bg-rose-500/15 disabled:opacity-50 transition"
                    title="Eliminar solicitud"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Cupones de Descuento */}
      <section className="bg-th-card border border-th-accent/35 rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Tag className="w-4 h-4 text-th-accent" />
          <h3 className="text-sm font-bold tracking-wider uppercase text-white">
            Cupones de Descuento
          </h3>
        </div>

        <form onSubmit={handleCreateCoupon} className="grid sm:grid-cols-3 gap-2">
          <input
            type="text"
            required
            maxLength={30}
            value={couponCodeInput}
            onChange={(e) => setCouponCodeInput(e.target.value.toUpperCase())}
            placeholder="Código (ej: EMILYY10)"
            className="bg-th-bg border border-th-accent/30 rounded-xl px-3 py-2 text-xs text-white uppercase"
          />
          <input
            type="number"
            required
            min={1}
            max={99}
            value={couponDiscountInput}
            onChange={(e) => setCouponDiscountInput(e.target.value)}
            placeholder="% Descuento (1-99)"
            className="bg-th-bg border border-th-accent/30 rounded-xl px-3 py-2 text-xs text-white"
          />
          <button
            type="submit"
            disabled={isCreatingCoupon}
            className="py-2 px-4 rounded-xl bg-th-accent hover:bg-th-glow disabled:opacity-60 text-th-bg font-bold text-xs flex items-center justify-center gap-1.5 transition"
          >
            {isCreatingCoupon ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            Crear cupón
          </button>
        </form>

        {isLoadingCoupons ? (
          <div className="py-4 flex justify-center text-th-accent">
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
        ) : coupons.length === 0 ? (
          <p className="text-xs text-th-muted/85 text-center py-3">
            No creaste cupones todavía. Cuando tengas uno activo, aparecerá el campo en el carrito.
          </p>
        ) : (
          <div className="space-y-2">
            {coupons.map((coupon) => (
              <div
                key={coupon.id}
                className="bg-th-bg border border-th-accent/25 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <strong className="text-white">{coupon.code}</strong>
                  <span className="text-th-accent font-bold ml-2">
                    {coupon.discountPercent}% OFF
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busyCouponId === coupon.id}
                    onClick={() => void handleToggleCouponActive(coupon)}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition ${
                      coupon.active
                        ? 'border-emerald-500/40 text-emerald-300 bg-emerald-500/10'
                        : 'border-th-accent/25 text-th-muted/85'
                    }`}
                  >
                    {coupon.active ? 'Activo' : 'Pausado'}
                  </button>
                  <button
                    type="button"
                    disabled={busyCouponId === coupon.id}
                    onClick={() => void handleDeleteCoupon(coupon.id)}
                    className="p-1.5 rounded-lg text-rose-300 hover:bg-rose-500/15 transition"
                    title="Eliminar cupón"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Preguntas Frecuentes (FAQ) */}
      <section className="bg-th-card border border-th-accent/35 rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-th-accent" />
          <h3 className="text-sm font-bold tracking-wider uppercase text-white">
            Preguntas Frecuentes (FAQ)
          </h3>
        </div>

        <form onSubmit={handleCreateFaq} className="space-y-2.5">
          <input
            type="text"
            required
            maxLength={250}
            value={faqQuestionInput}
            onChange={(e) => setFaqQuestionInput(e.target.value)}
            placeholder="Pregunta (ej: ¿Cuánto demoran los envíos?)"
            className="w-full bg-th-bg border border-th-accent/30 rounded-xl px-3 py-2 text-xs text-white"
          />
          <textarea
            rows={2}
            required
            maxLength={2000}
            value={faqAnswerInput}
            onChange={(e) => setFaqAnswerInput(e.target.value)}
            placeholder="Respuesta..."
            className="w-full bg-th-bg border border-th-accent/30 rounded-xl px-3 py-2 text-xs text-white"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isCreatingFaq}
              className="px-4 py-2 rounded-xl bg-th-accent hover:bg-th-glow disabled:opacity-60 text-th-bg font-bold text-xs flex items-center gap-1.5 transition"
            >
              {isCreatingFaq ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              Agregar FAQ
            </button>
          </div>
        </form>

        {isLoadingFaqs ? (
          <div className="py-4 flex justify-center text-th-accent">
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
        ) : faqs.length === 0 ? (
          <p className="text-xs text-th-muted/85 text-center py-3">
            No cargaste preguntas frecuentes todavía. Cuando agregues una, aparecerá en la tienda.
          </p>
        ) : (
          <div className="space-y-2">
            {faqs.map((faq) => (
              <div
                key={faq.id}
                className="bg-th-bg border border-th-accent/25 rounded-xl p-3 flex items-start justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <strong className="text-white block">{faq.question}</strong>
                  <p className="text-th-muted whitespace-pre-line">{faq.answer}</p>
                </div>
                <button
                  type="button"
                  disabled={busyFaqId === faq.id}
                  onClick={() => void handleDeleteFaq(faq.id)}
                  className="p-1.5 rounded-lg text-rose-300 hover:bg-rose-500/15 shrink-0 transition"
                  title="Eliminar FAQ"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {previewRefImage && (
        <div
          onClick={() => setPreviewRefImage(null)}
          className="fixed inset-0 z-[70] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="relative max-w-lg w-full">
            <button
              type="button"
              onClick={() => setPreviewRefImage(null)}
              className="absolute -top-10 right-0 p-2 rounded-full bg-th-card text-white"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={previewRefImage}
              alt="Referencia ampliada"
              className="w-full max-h-[80vh] object-contain rounded-2xl border border-th-accent/40"
            />
          </div>
        </div>
      )}
    </>
  );
}
