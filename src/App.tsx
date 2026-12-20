import React, { Suspense, lazy, useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { AppHeader } from './components/AppHeader';
import { BottomNav } from './components/BottomNav';
import { DemoBar } from './components/DemoBar';
import { OverlayHost } from './components/overlays/OverlayHost';
import { PushBanner } from './components/PushBanner';
import { ReceiptModal } from './components/ReceiptModal';
import { SidebarDrawer } from './components/SidebarDrawer';
import { SystemToasts } from './components/SystemToasts';
import { WebSidebar } from './components/WebSidebar';
import { useApp } from './context/app-context';
import { AppProvider } from './context/AppProvider';
import { screenLabel } from './data/navigation';
import { isInstalledApp } from './lib/install';
import { publicDemo } from './lib/publicDemo';
import { BookingScreen } from './screens/BookingScreen';
import { HomeScreen } from './screens/HomeScreen';
import { MessagesScreen } from './screens/MessagesScreen';
import { QueueScreen } from './screens/QueueScreen';
import { ServicesScreen } from './screens/ServicesScreen';
import { StoreScreen } from './screens/StoreScreen';
import type { ScreenId } from './types';

// Pantallas solo del personal: se descargan aparte, el cliente nunca las baja.
const PanelScreen = lazy(() => import('./screens/panel/PanelScreen').then((m) => ({ default: m.PanelScreen })));
const PremiosScreen = lazy(() => import('./screens/panel/PremiosScreen').then((m) => ({ default: m.PremiosScreen })));
const AuditLogScreen = lazy(() => import('./screens/AuditLogScreen').then((m) => ({ default: m.AuditLogScreen })));
const CashAndOpsScreen = lazy(() => import('./screens/CashAndOpsScreen').then((m) => ({ default: m.CashAndOpsScreen })));
const ClientsScreen = lazy(() => import('./screens/ClientsScreen').then((m) => ({ default: m.ClientsScreen })));
const RatesAdminScreen = lazy(() => import('./screens/RatesAdminScreen').then((m) => ({ default: m.RatesAdminScreen })));
const RolesScreen = lazy(() => import('./screens/RolesSystemScreen').then((m) => ({ default: m.RolesScreen })));
const SystemScreen = lazy(() => import('./screens/RolesSystemScreen').then((m) => ({ default: m.SystemScreen })));
const OverlaysScreen = lazy(() => import('./screens/OverlaysScreen').then((m) => ({ default: m.OverlaysScreen })));
// Premios viven apagados por defecto: su pantalla carga solo cuando se encienden y alguien la abre.
const LoyaltyScreen = lazy(() => import('./screens/LoyaltyScreen').then((m) => ({ default: m.LoyaltyScreen })));
const PresentationTour = lazy(() => import('./presentation/PresentationTour'));
// Herramientas del personal: se descargan la primera vez que se abren.
const ConfirmPaymentModal = lazy(() => import('./components/ConfirmPaymentModal').then((m) => ({ default: m.ConfirmPaymentModal })));
const ScannerModal = lazy(() => import('./components/ScannerModal').then((m) => ({ default: m.ScannerModal })));
const loadLoginModal = () => import('./components/LoginModal').then((m) => ({ default: m.LoginModal }));
const LoginModal = lazy(loadLoginModal);

const ScreenFallback: React.FC = () => (
  <div className="p-8 flex justify-center" role="status" aria-label="Cargando">
    <span className="h-6 w-6 rounded-full border-2 border-zinc-700 border-t-red-500 animate-spin" />
  </div>
);

const SCREENS: Record<ScreenId, React.ComponentType> = {
  inicio: HomeScreen,
  servicios: ServicesScreen,
  reservas: BookingScreen,
  fidelidad: LoyaltyScreen,
  mensajes: MessagesScreen,
  cola: QueueScreen,
  tienda: StoreScreen,
  dashboard: PanelScreen,
  clientes: ClientsScreen,
  tasas: RatesAdminScreen,
  roles: RolesScreen,
  sistema: SystemScreen,
  bitacora: AuditLogScreen,
  operaciones: CashAndOpsScreen,
  avisos: OverlaysScreen,
  premios: PremiosScreen,
};

/** «← Panel» arriba de cada módulo del personal en el teléfono (la web tiene el menú lateral). */
const PanelCrumb: React.FC = () => {
  const { activeScreen, isStaff, screens, navigate, roleConfig, webPanel, fullTools } = useApp();
  if (!isStaff || webPanel || !screens.has('dashboard') || activeScreen === 'dashboard' || activeScreen === 'inicio') return null;
  const label = screenLabel(roleConfig, activeScreen, fullTools);
  return (
    <div className="px-3.5 pt-3 -mb-1.5 flex items-center gap-1.5 text-[12px]">
      <button onClick={() => navigate('dashboard')} className="font-bold text-red-400 hover:text-red-300 flex items-center gap-1">
        <ArrowLeft className="w-3.5 h-3.5" />
        Panel
      </button>
      {label && <span className="text-zinc-500 truncate">/ {label}</span>}
    </div>
  );
};

/** Teléfono (o marco de teléfono en escritorio). */
const PHONE_FRAME =
  'w-full h-[calc(100dvh_-_var(--demo-bar))] sm:h-[min(900px,calc(100dvh_-_2rem_-_var(--demo-bar)))] sm:max-w-[420px] sm:rounded-[34px] sm:border sm:border-zinc-800/90 sm:shadow-[0_24px_80px_-12px_rgba(0,0,0,0.9),0_0_0_1px_rgba(220,38,38,0.12)] bg-[#09090B] flex flex-col app-frame relative';
/** Web de computadora para el personal. */
const WEB_FRAME =
  'w-full max-w-[1240px] h-[calc(100dvh_-_2rem_-_var(--demo-bar))] rounded-2xl border border-zinc-800/90 shadow-[0_24px_80px_-12px_rgba(0,0,0,0.9)] bg-[#09090B] flex app-frame relative';

const Shell: React.FC = () => {
  const { activeScreen, presentation, isStaff, scannerOpen, paymentBookingId, loginOpen, session, data, webPanel } = useApp();
  const Screen = SCREENS[activeScreen];
  const [installed] = useState(isInstalledApp);
  const demoBar = publicDemo && data.demoMode && !installed && !presentation;

  // Quien no entró todavía probablemente lo haga: la ventana de entrar se descarga en segundo plano.
  useEffect(() => {
    if (session.loggedIn) return;
    const timer = window.setTimeout(() => void loadLoginModal(), 1500);
    return () => window.clearTimeout(timer);
  }, [session.loggedIn]);

  return (
    <div
      style={demoBar ? ({ '--demo-bar': '2.75rem' } as React.CSSProperties) : undefined}
      className="min-h-dvh w-full bg-[#050507] flex justify-center pt-[var(--demo-bar)] sm:items-center sm:pt-[calc(1rem_+_var(--demo-bar))] sm:pb-4 sm:px-4"
    >
      {demoBar && <DemoBar />}
      {!presentation && <PushBanner />}
      <ReceiptModal />
      {isStaff && (paymentBookingId || scannerOpen) && (
        <Suspense fallback={null}>
          {paymentBookingId && <ConfirmPaymentModal />}
          {scannerOpen && <ScannerModal />}
        </Suspense>
      )}
      <OverlayHost />
      {loginOpen && (
        <Suspense fallback={null}>
          <LoginModal />
        </Suspense>
      )}
      {presentation && (
        <Suspense fallback={null}>
          <PresentationTour />
        </Suspense>
      )}

      {/* Pantalla completa en teléfonos; en escritorio, marco de teléfono que cabe en la ventana. El personal,
          en la web, trabaja a lo ancho con menú lateral. Solo se desplaza el contenido. */}
      <div data-app-frame className={webPanel ? WEB_FRAME : PHONE_FRAME}>
        {webPanel && <WebSidebar />}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col relative">
          <AppHeader />
          <main className="flex-1 min-h-0 overflow-y-auto no-scrollbar pb-6">
            <div className={webPanel ? 'max-w-[880px] mx-auto px-3 py-2' : undefined}>
              <PanelCrumb />
              <Suspense fallback={<ScreenFallback />}>
                <Screen key={activeScreen} />
              </Suspense>
            </div>
          </main>
          {!webPanel && <BottomNav />}
          <SystemToasts />
        </div>
        {!webPanel && <SidebarDrawer />}
      </div>
    </div>
  );
};

export function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}

export default App;
