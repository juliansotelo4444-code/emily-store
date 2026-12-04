const SPOTIFY_PATH_REGEX =
  /^\/(?:intl-[a-z-]+\/)?(?:embed\/)?(track|playlist|album|artist)\/([A-Za-z0-9]+)(?:\/.*)?$/i;

export function toSpotifyEmbedUrl(rawUrl?: string | null): string | null {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'open.spotify.com') {
      return null;
    }
    const match = parsed.pathname.match(SPOTIFY_PATH_REGEX);
    if (!match) return null;
    const type = match[1].toLowerCase();
    const id = match[2];
    return `https://open.spotify.com/embed/${type}/${id}?utm_source=generator&theme=0`;
  } catch {
    return null;
  }
}
