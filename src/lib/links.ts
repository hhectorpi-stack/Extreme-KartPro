/**
 * Enlaces que se pueden abrir desde un aviso: solo http(s).
 * Rechaza javascript:, data:, file: y cualquier otro esquema.
 */
export function safeWebUrl(raw: string): string | null {
  const text = raw.trim();
  if (!text) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (!url.hostname || !url.hostname.includes('.')) return null;
    return url.href;
  } catch {
    return null;
  }
}

/** Imagen aceptada para un aviso: subida (data:image/png|jpeg|webp|gif) o una dirección https. */
export function isSafeImageSrc(src: string): boolean {
  if (/^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(src)) return true;
  // Imágenes que vienen con la app (mismo origen).
  if (/^\/images\/[\w-]+(\/[\w-]+)*\.(png|jpe?g|webp|gif)$/i.test(src)) return true;
  const web = safeWebUrl(src);
  return !!web && web.startsWith('https://');
}
