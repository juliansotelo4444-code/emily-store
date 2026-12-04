import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  HelpCircle,
  Loader2,
  MessageSquareWarning,
  Palette,
  Send,
  Upload,
  X,
} from 'lucide-react';
import { submitCustomOrder, submitInquiry } from '../api/storeApi';
import { FaqItem, InquiryType } from '../types/store';
import { handleImageError } from '../utils/imageFallback';
import { compressImageFile } from '../utils/imageUpload';

interface AboutSectionProps {
  title: string;
  text: string;
  imageUrl?: string | null;
}

export function AboutSection({ title, text, imageUrl }: AboutSectionProps) {
  const paragraphs = text
    .split('\n')
    .map((p) => p.trim())
    .filter(Boolean);
  const cleanImageUrl = imageUrl?.trim();

  return (
    <section className="mt-10 glass-card border border-th-accent/30 rounded-2xl p-6 sm:p-8 shadow-[0_12px_36px_rgba(0,0,0,0.28)]">
      <div
        className={
          cleanImageUrl ? 'grid md:grid-cols-2 gap-6 items-center' : undefined
        }
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <h2 className="font-serif text-2xl sm:text-3xl font-bold chrome-text tracking-wide flex items-center gap-2.5">
              <span className="text-th-accent text-lg" aria-hidden="true">
                ✦
              </span>
              {title}
            </h2>
            <div className="w-16 h-0.5 rounded-full bg-gradient-to-r from-th-accent to-transparent animate-draw-line" />
          </div>

          <div className="space-y-3 text-sm text-th-muted leading-relaxed">
            {paragraphs.map((para, idx) => (
              <p key={idx}>{para}</p>
            ))}
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <span className="px-3 py-1 rounded-full bg-th-bg border border-th-accent/30 text-[11px] font-medium text-th-glow">
              ✦ Entregas inmediatas en Merlo
            </span>
            <span className="px-3 py-1 rounded-full bg-th-bg border border-th-accent/30 text-[11px] font-medium text-th-glow">
              ✦ Envíos a todo el país
            </span>
          </div>
        </div>

        {cleanImageUrl && (
          <div className="rounded-2xl overflow-hidden border border-th-accent/35 shadow-[0_10px_30px_rgb(var(--th-accent)/0.18)] bg-th-bg">
            <img
              src={cleanImageUrl}
              alt={title}
              loading="lazy"
              decoding="async"
              onError={handleImageError}
              className="w-full max-h-[420px] object-cover"
            />
          </div>
        )}
      </div>
    </section>
  );
}

interface FaqSectionProps {
  faqs: FaqItem[];
}

export function FaqSection({ faqs }: FaqSectionProps) {
  const [openId, setOpenId] = useState<string | null>(null);

  if (faqs.length === 0) return null;

  return (
    <section className="mt-8 glass-card border border-th-accent/30 rounded-2xl p-6 sm:p-8 space-y-4 shadow-[0_12px_36px_rgba(0,0,0,0.28)]">
      <h2 className="font-serif text-xl sm:text-2xl font-bold chrome-text tracking-wide flex items-center gap-2">
        <span className="text-th-accent text-base" aria-hidden="true">✦</span>
        Preguntas Frecuentes
      </h2>

      <div className="space-y-2.5">
        {faqs.map((faq) => {
          const isOpen = openId === faq.id;
          return (
            <div
              key={faq.id}
              className="bg-th-bg border border-th-accent/25 rounded-xl overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setOpenId(isOpen ? null : faq.id)}
                className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left text-xs sm:text-sm font-semibold text-white hover:bg-th-accent/10 transition"
              >
                <span>{faq.question}</span>
                <ChevronDown
                  className={`w-4 h-4 text-th-accent shrink-0 transition-transform ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {isOpen && (
                <div className="px-4 pb-3.5 pt-1 text-xs text-th-muted whitespace-pre-line leading-relaxed border-t border-th-accent/15">
                  {faq.answer}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

interface CustomOrderSectionProps {
  whatsappPhone?: string;
  onToast: (message: string, type?: 'success' | 'error') => void;
}

export function CustomOrderSection({
  whatsappPhone,
  onToast,
}: CustomOrderSectionProps) {
  const [garmentType, setGarmentType] = useState<string>('Remera');
  const [size, setSize] = useState<string>('M');
  const [color, setColor] = useState<string>('');
  const [idea, setIdea] = useState<string>('');
  const [referenceImageUrl, setReferenceImageUrl] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>('');
  const [contact, setContact] = useState<string>('');
  const [isProcessingImage, setIsProcessingImage] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [lastSubmittedSummary, setLastSubmittedSummary] = useState<string | null>(
    null
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsProcessingImage(true);
    try {
      const dataUrl = await compressImageFile(file, {
        maxWidth: 900,
        maxHeight: 900,
      });
      setReferenceImageUrl(dataUrl);
      onToast('Imagen de referencia cargada.');
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : 'No se pudo cargar la imagen.',
        'error'
      );
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = customerName.trim();
    const trimmedIdea = idea.trim();

    if (!trimmedName) {
      onToast('Ingresá tu nombre.', 'error');
      return;
    }
    if (trimmedIdea.length < 3) {
      onToast('Contanos un poco más sobre tu diseño.', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      await submitCustomOrder({
        garmentType,
        size: size.trim() || 'M',
        color: color.trim() || undefined,
        idea: trimmedIdea,
        referenceImageUrl: referenceImageUrl.trim() || undefined,
        customerName: trimmedName,
        contact: contact.trim() || undefined,
      });

      const summary = [
        '¡Hola Emilyy Store! Envié un pedido personalizado:',
        `• Prenda: ${garmentType}`,
        `• Talle: ${size}`,
        color.trim() ? `• Color: ${color.trim()}` : '',
        `• Idea: ${trimmedIdea}`,
        `• Cliente: ${trimmedName}`,
        contact.trim() ? `• Contacto: ${contact.trim()}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      setLastSubmittedSummary(summary);
      setColor('');
      setIdea('');
      setReferenceImageUrl('');
      setCustomerName('');
      setContact('');
      onToast('¡Recibimos tu solicitud de diseño personalizado!');
    } catch (err) {
      onToast(
        err instanceof Error
          ? err.message
          : 'No pudimos enviar tu pedido personalizado.',
        'error'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const cleanPhone = (whatsappPhone || '').replace(/\D/g, '');

  return (
    <section className="mt-8 glass-card border border-th-accent/30 rounded-2xl p-6 sm:p-8 space-y-5 shadow-[0_12px_36px_rgba(0,0,0,0.28)]">
      <div className="flex items-start gap-3">
        <div className="p-2.5 rounded-full bg-th-accent/15 border border-th-accent/30 text-th-glow shrink-0">
          <Palette className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <h2 className="font-serif text-xl sm:text-2xl font-bold chrome-text tracking-wide">
            Pedí tu Personalizado
          </h2>
          <p className="text-xs text-th-muted">
            Elegí prenda, talle y contanos qué diseño o artista querés estampar. Podés adjuntar una foto de referencia.
          </p>
        </div>
      </div>

      {lastSubmittedSummary && (
        <div className="bg-emerald-950/50 border border-emerald-500/40 rounded-xl p-4 space-y-2.5 text-xs text-emerald-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              ¡Tu solicitud quedó registrada! También podés enviarla directo por WhatsApp para coordinar más rápido.
            </span>
          </div>
          {cleanPhone.length >= 8 && (
            <button
              type="button"
              onClick={() =>
                window.open(
                  `https://wa.me/${cleanPhone}?text=${encodeURIComponent(
                    lastSubmittedSummary
                  )}`,
                  '_blank',
                  'noopener,noreferrer'
                )
              }
              className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-th-bg font-bold text-xs inline-flex items-center gap-1.5 transition"
            >
              <Send className="w-3.5 h-3.5" />
              Enviar resumen por WhatsApp
            </button>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] text-th-muted mb-1">
              Prenda
            </label>
            <select
              value={garmentType}
              onChange={(e) => setGarmentType(e.target.value)}
              className="w-full bg-th-bg border border-th-accent/30 rounded-xl px-3 py-2.5 text-xs text-white"
            >
              <option value="Remera">Remera</option>
              <option value="Top">Top</option>
              <option value="Buzo Canguro">Buzo Canguro</option>
              <option value="Buzo Cuello Redondo">Buzo Cuello Redondo</option>
              <option value="Accesorio">Accesorio</option>
              <option value="Otro">Otro</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-th-muted mb-1">
              Talle
            </label>
            <select
              value={size}
              onChange={(e) => setSize(e.target.value)}
              className="w-full bg-th-bg border border-th-accent/30 rounded-xl px-3 py-2.5 text-xs text-white"
            >
              <option value="S">S</option>
              <option value="M">M</option>
              <option value="L">L</option>
              <option value="XL">XL</option>
              <option value="XXL">XXL</option>
              <option value="A confirmar">A confirmar</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-th-muted mb-1">
              Color (opcional)
            </label>
            <input
              type="text"
              maxLength={60}
              value={color}
              onChange={(e) => setColor(e.target.value)}
              placeholder="Ej: Negro, Blanco, Lila..."
              className="w-full bg-th-bg border border-th-accent/30 rounded-xl px-3 py-2.5 text-xs text-white placeholder-th-muted/75"
            />
          </div>
        </div>

        <textarea
          rows={3}
          required
          maxLength={1500}
          value={idea}
          onChange={(e) => setIdea(e.target.value)}
          placeholder="Describí el diseño, artista, frase o ubicación de la estampa (frente/dorso)..."
          className="w-full bg-th-bg border border-th-accent/30 rounded-xl px-4 py-2.5 text-xs text-white placeholder-th-muted/75"
        />

        <div className="space-y-2">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="url"
              value={
                referenceImageUrl.startsWith('data:image/')
                  ? ''
                  : referenceImageUrl
              }
              onChange={(e) => setReferenceImageUrl(e.target.value)}
              placeholder={
                referenceImageUrl.startsWith('data:image/')
                  ? 'Foto de referencia cargada desde tu dispositivo'
                  : 'URL de imagen de referencia (opcional) o subí una foto'
              }
              className="flex-1 bg-th-bg border border-th-accent/30 rounded-xl px-3 py-2 text-xs text-white placeholder-th-muted/75"
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
            <button
              type="button"
              disabled={isProcessingImage}
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2 rounded-xl border border-th-accent/50 text-th-glow hover:bg-th-accent/15 disabled:opacity-60 font-semibold text-xs flex items-center justify-center gap-1.5 transition shrink-0"
            >
              {isProcessingImage ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Procesando...
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5" />
                  Subir referencia
                </>
              )}
            </button>
          </div>

          {referenceImageUrl && (
            <div className="flex items-center justify-between gap-3 bg-th-bg border border-th-accent/25 rounded-xl p-2">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={referenceImageUrl}
                  alt="Referencia de diseño"
                  onError={handleImageError}
                  className="w-12 h-12 rounded-lg object-cover bg-th-card shrink-0"
                />
                <span className="text-[11px] text-th-glow truncate">
                  Referencia adjunta
                </span>
              </div>
              <button
                type="button"
                onClick={() => setReferenceImageUrl('')}
                className="p-1.5 rounded-lg text-th-muted hover:text-white hover:bg-th-accent/15"
                title="Quitar referencia"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <input
            type="text"
            required
            maxLength={100}
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Tu nombre"
            className="w-full bg-th-bg border border-th-accent/30 rounded-xl px-4 py-2.5 text-xs text-white placeholder-th-muted/75"
          />
          <input
            type="text"
            maxLength={120}
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="Tu WhatsApp o Instagram (opcional)"
            className="w-full bg-th-bg border border-th-accent/30 rounded-xl px-4 py-2.5 text-xs text-white placeholder-th-muted/75"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSubmitting || isProcessingImage}
            className="px-6 py-2.5 rounded-xl btn-shimmer disabled:opacity-60 text-th-bg font-extrabold text-xs uppercase tracking-wider flex items-center gap-2 shadow-[0_0_18px_rgb(var(--th-accent)/0.35)] transition"
          >
            {isSubmitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            Enviar pedido personalizado
          </button>
        </div>
      </form>
    </section>
  );
}

interface InquirySectionProps {
  onToast: (message: string, type?: 'success' | 'error') => void;
}

export function InquirySection({ onToast }: InquirySectionProps) {
  const [type, setType] = useState<InquiryType>('PREGUNTA');
  const [name, setName] = useState<string>('');
  const [contact, setContact] = useState<string>('');
  const [message, setMessage] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [sentConfirmation, setSentConfirmation] = useState<boolean>(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedMessage = message.trim();

    if (!trimmedName) {
      onToast('Ingresá tu nombre para poder responderte.', 'error');
      return;
    }
    if (trimmedMessage.length < 3) {
      onToast('Escribí un mensaje un poco más detallado.', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      await submitInquiry({
        type,
        name: trimmedName,
        contact: contact.trim() || undefined,
        message: trimmedMessage,
      });
      setName('');
      setContact('');
      setMessage('');
      setSentConfirmation(true);
      onToast(
        type === 'QUEJA'
          ? 'Registramos tu mensaje. ¡Gracias por escribirnos!'
          : 'Enviamos tu pregunta. ¡Te respondemos pronto!'
      );
    } catch (err) {
      onToast(
        err instanceof Error
          ? err.message
          : 'No pudimos enviar tu consulta. Reintentá en unos minutos.',
        'error'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="mt-8 glass-card border border-th-accent/30 rounded-2xl p-6 sm:p-8 space-y-5 shadow-[0_12px_36px_rgba(0,0,0,0.28)]">
      <div className="space-y-1">
        <h2 className="font-serif text-xl sm:text-2xl font-bold chrome-text tracking-wide flex items-center gap-2">
          <span className="text-th-accent text-base" aria-hidden="true">✦</span>
          Consultas y Sugerencias
        </h2>
        <p className="text-xs text-th-muted">
          ¿Tenés dudas sobre talles, envíos o algún inconveniente con tu compra? Escribinos acá.
        </p>
      </div>

      {sentConfirmation && (
        <div className="bg-emerald-950/50 border border-emerald-500/40 rounded-xl p-3.5 flex items-center gap-2.5 text-xs text-emerald-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>
            ¡Recibimos tu mensaje! Nuestro equipo lo revisará desde el panel de la tienda.
          </span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setType('PREGUNTA');
              setSentConfirmation(false);
            }}
            className={`py-2.5 px-3 rounded-xl border text-[11px] sm:text-xs font-bold whitespace-nowrap flex items-center justify-center gap-1.5 sm:gap-2 transition ${
              type === 'PREGUNTA'
                ? 'bg-th-accent text-th-bg border-th-accent'
                : 'bg-th-bg text-th-glow border-th-accent/30 hover:bg-th-accent/10'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            Pregunta
          </button>
          <button
            type="button"
            onClick={() => {
              setType('QUEJA');
              setSentConfirmation(false);
            }}
            className={`py-2.5 px-3 rounded-xl border text-[11px] sm:text-xs font-bold whitespace-nowrap flex items-center justify-center gap-1.5 sm:gap-2 transition ${
              type === 'QUEJA'
                ? 'bg-amber-400 text-th-bg border-amber-400'
                : 'bg-th-bg text-th-glow border-th-accent/30 hover:bg-th-accent/10'
            }`}
          >
            <MessageSquareWarning className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            Sugerencia / Reclamo
          </button>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <input
            type="text"
            required
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Tu nombre"
            className="w-full bg-th-bg border border-th-accent/30 rounded-xl px-4 py-2.5 text-xs text-white placeholder-th-muted/75 focus:outline-none focus:border-th-accent"
          />
          <input
            type="text"
            maxLength={120}
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="WhatsApp, IG o Email (opcional)"
            className="w-full bg-th-bg border border-th-accent/30 rounded-xl px-4 py-2.5 text-xs text-white placeholder-th-muted/75 focus:outline-none focus:border-th-accent"
          />
        </div>

        <textarea
          rows={3}
          required
          maxLength={1500}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={
            type === 'QUEJA'
              ? 'Contanos qué ocurrió para poder solucionarlo lo antes posible...'
              : 'Escribí tu consulta sobre talles, estampas, stock o envíos...'
          }
          className="w-full bg-th-bg border border-th-accent/30 rounded-xl px-4 py-2.5 text-xs text-white placeholder-th-muted/75 focus:outline-none focus:border-th-accent"
        />

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-6 py-2.5 rounded-xl btn-shimmer disabled:opacity-60 text-th-bg font-extrabold text-xs uppercase tracking-wider flex items-center gap-2 shadow-[0_0_18px_rgb(var(--th-accent)/0.35)] transition"
          >
            {isSubmitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            Enviar {type === 'QUEJA' ? 'sugerencia / reclamo' : 'pregunta'}
          </button>
        </div>
      </form>
    </section>
  );
}
