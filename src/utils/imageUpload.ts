export interface ImageCompressOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
}

const MAX_RAW_BYTES = 15 * 1024 * 1024;
const MAX_DATA_URL_LENGTH = 2_500_000;

function loadImageElement(objectUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error('No se pudo leer la imagen seleccionada.'));
    img.src = objectUrl;
  });
}

function encodeCanvas(
  img: HTMLImageElement,
  targetWidth: number,
  targetHeight: number,
  quality: number
): string {
  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Tu navegador no pudo procesar la imagen.');
  }
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const webp = canvas.toDataURL('image/webp', quality);
  if (webp.startsWith('data:image/webp')) {
    return webp;
  }

  // Fallback a JPEG con fondo blanco para evitar transparencias negras en PNGs
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  return canvas.toDataURL('image/jpeg', quality);
}

export async function compressImageFile(
  file: File,
  options: ImageCompressOptions = {}
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Seleccioná un archivo de imagen válido (JPG, PNG, WEBP o GIF).');
  }
  if (file.size > MAX_RAW_BYTES) {
    throw new Error('La imagen supera los 15 MB. Elegí una foto más liviana.');
  }

  const maxWidth = options.maxWidth ?? 900;
  const maxHeight = options.maxHeight ?? 900;
  const quality = options.quality ?? 0.82;

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const ratio = Math.min(1, maxWidth / img.width, maxHeight / img.height);
    const targetWidth = Math.max(1, Math.round(img.width * ratio));
    const targetHeight = Math.max(1, Math.round(img.height * ratio));

    let result = encodeCanvas(img, targetWidth, targetHeight, quality);
    if (result.length > MAX_DATA_URL_LENGTH) {
      result = encodeCanvas(img, targetWidth, targetHeight, 0.65);
    }
    if (result.length > MAX_DATA_URL_LENGTH) {
      throw new Error('La imagen sigue siendo muy pesada. Probá con otra más chica.');
    }

    return result;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
