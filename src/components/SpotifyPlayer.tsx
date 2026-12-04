import React, { useMemo, useState } from 'react';
import { ChevronDown, Music2 } from 'lucide-react';
import { toSpotifyEmbedUrl } from '../utils/spotify';

interface SpotifyPlayerProps {
  spotifyUrl?: string | null;
}

export function SpotifyPlayer({ spotifyUrl }: SpotifyPlayerProps) {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [hasMountedEmbed, setHasMountedEmbed] = useState<boolean>(false);

  const embedUrl = useMemo(() => toSpotifyEmbedUrl(spotifyUrl), [spotifyUrl]);

  if (!embedUrl) return null;

  const handleToggle = () => {
    if (!hasMountedEmbed) {
      setHasMountedEmbed(true);
    }
    setIsOpen((prev) => !prev);
  };

  return (
    <div className="fixed bottom-4 left-4 sm:bottom-5 sm:left-5 z-40 flex flex-col items-start">
      {hasMountedEmbed && (
        <div
          className={`transition-all duration-300 ${
            isOpen
              ? 'w-[calc(100vw-2rem)] max-w-[330px] opacity-100 mb-2.5'
              : 'w-0 h-0 opacity-0 pointer-events-none overflow-hidden'
          }`}
          aria-hidden={!isOpen}
        >
          <div className="glass-card border border-th-accent/40 rounded-2xl p-2 shadow-[0_14px_38px_rgba(0,0,0,0.65)]">
            <div className="flex items-center justify-between px-2 pb-1.5 text-[11px] font-semibold text-th-glow">
              <span className="flex items-center gap-1.5">
                <Music2 className="w-3.5 h-3.5 text-th-accent" />
                Música de la tienda
              </span>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1 rounded-full hover:bg-th-accent/15 text-th-muted hover:text-white transition"
                title="Minimizar reproductor"
                aria-label="Minimizar reproductor de Spotify"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
            <iframe
              title="Reproductor de Spotify de EMILYY STORE"
              src={embedUrl}
              width="100%"
              height="152"
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              loading="lazy"
              className="rounded-xl border-0"
            />
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={handleToggle}
        className="flex items-center gap-2 px-3.5 py-2.5 rounded-full glass-card border border-th-accent/45 text-th-glow hover:border-th-glow shadow-[0_0_20px_rgb(var(--th-accent)/0.3)] hover:scale-105 transition text-xs font-bold"
        aria-label={isOpen ? 'Minimizar música' : 'Abrir reproductor de música'}
      >
        <Music2 className="w-4 h-4 text-th-accent" />
        <span>{isOpen ? 'Minimizar' : 'Música'}</span>
      </button>
    </div>
  );
}
