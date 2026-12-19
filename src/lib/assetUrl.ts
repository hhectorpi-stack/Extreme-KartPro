/**
 * Ruta de un archivo de public/ según dónde esté publicada la app: en la raíz de un dominio
 * o dentro de una carpeta (GitHub Pages: /Extreme-KartPro/). Las imágenes subidas (data:) y
 * los enlaces https quedan igual. En los datos siempre se guarda la forma corta: /images/….
 */
export function assetUrl(src: string, base: string = import.meta.env.BASE_URL): string {
  return src.startsWith('/') && !src.startsWith('//') ? base.replace(/\/$/, '') + src : src;
}
