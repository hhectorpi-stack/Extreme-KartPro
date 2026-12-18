/**
 * ¿Corre como app instalada? PWA agregada a la pantalla de inicio, o la app de
 * Android (AAB / Trusted Web Activity), que abre en modo standalone y llega con
 * `android-app://` como referente.
 */
export function isInstalledApp(): boolean {
  try {
    const modes = ['standalone', 'fullscreen', 'minimal-ui'];
    if (modes.some((m) => window.matchMedia(`(display-mode: ${m})`).matches)) return true;
    if ((navigator as Navigator & { standalone?: boolean }).standalone) return true;
    return document.referrer.startsWith('android-app://');
  } catch {
    return false;
  }
}
