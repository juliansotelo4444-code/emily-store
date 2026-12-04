import React from 'react';
import { Loader2, Lock, X } from 'lucide-react';

interface AdminLoginModalProps {
  isOpen: boolean;
  pinInput: string;
  pinError: string | null;
  isVerifying: boolean;
  onPinChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export function AdminLoginModal({
  isOpen,
  pinInput,
  pinError,
  isVerifying,
  onPinChange,
  onSubmit,
  onClose,
}: AdminLoginModalProps) {
  if (!isOpen) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <form
        onSubmit={onSubmit}
        className="w-full max-w-sm glass-card border border-th-accent/45 rounded-2xl p-6 space-y-4 shadow-[0_24px_60px_rgba(0,0,0,0.65)] animate-modal-in"
      >
        <div className="flex justify-center">
          <img
            src="/logo.jpg?v=2"
            alt="EMILYY STORE"
            className="w-full max-w-[280px] h-[98px] mx-auto rounded-xl object-cover object-center border border-th-accent/40 shadow-[0_0_22px_rgb(var(--th-accent)/0.35)]"
          />
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-th-glow">
            <Lock className="w-4 h-4 text-th-accent" />
            <h3 className="font-bold text-base">Acceso Panel Admin</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-th-muted hover:text-white"
            aria-label="Cerrar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-th-muted">
          Ingresá la contraseña de administrador.
        </p>

        <input
          type="password"
          autoFocus
          value={pinInput}
          onChange={(e) => onPinChange(e.target.value)}
          placeholder="Contraseña de administrador"
          className="w-full bg-th-bg border border-th-accent/30 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-th-accent"
        />

        {pinError && <p className="text-xs text-rose-400">{pinError}</p>}

        <button
          type="submit"
          disabled={isVerifying}
          className="w-full py-2.5 rounded-xl btn-shimmer disabled:opacity-60 text-th-bg font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_18px_rgb(var(--th-accent)/0.35)] transition"
        >
          {isVerifying && <Loader2 className="w-4 h-4 animate-spin" />}
          Ingresar
        </button>
      </form>
    </div>
  );
}
