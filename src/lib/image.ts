/** Tamaño máximo de una imagen de aviso ya comprimida (caracteres del data URL ≈ 300 KB). */
export const MAX_OVERLAY_IMAGE_CHARS = 420_000;

const MAX_SIDE = 1080;
const MAX_INPUT_BYTES = 15 * 1024 * 1024;

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('No se pudo leer la imagen.'));
    };
    img.src = url;
  });
}

/**
 * Reduce la foto a 1080 px por lado y la pasa a JPEG, bajando la calidad hasta
 * que entre en el almacenamiento del teléfono. Devuelve un data URL.
 */
export async function compressImage(file: File): Promise<{ ok: true; dataUrl: string } | { ok: false; error: string }> {
  if (!file.type.startsWith('image/')) return { ok: false, error: 'El archivo no es una imagen.' };
  if (file.size > MAX_INPUT_BYTES) return { ok: false, error: 'La imagen pesa más de 15 MB.' };
  try {
    const img = await loadImage(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { ok: false, error: 'Este navegador no puede procesar imágenes.' };
    // Fondo oscuro para PNG con transparencia (JPEG no la admite).
    ctx.fillStyle = '#09090B';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    for (const quality of [0.85, 0.75, 0.65, 0.55, 0.45]) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (dataUrl.length <= MAX_OVERLAY_IMAGE_CHARS) return { ok: true, dataUrl };
    }
    return { ok: false, error: 'La imagen es demasiado grande incluso comprimida. Prueba con otra.' };
  } catch {
    return { ok: false, error: 'No se pudo leer la imagen.' };
  }
}
