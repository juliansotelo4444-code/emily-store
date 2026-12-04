import React from 'react';

export const FALLBACK_IMAGE_URL = '/logo.jpg';

export function handleImageError(
  e: React.SyntheticEvent<HTMLImageElement>
): void {
  const img = e.currentTarget;
  if (img.dataset.fallbackApplied === '1') return;
  img.dataset.fallbackApplied = '1';
  img.src = FALLBACK_IMAGE_URL;
}
