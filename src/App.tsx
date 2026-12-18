import React, { Suspense, lazy } from 'react';
import { AppHeader } from './components/AppHeader';
import { BottomNav } from './components/BottomNav';
import { ConfirmPaymentModal } from './components/ConfirmPaymentModal';
import { LoginModal } from './components/LoginModal';
import { PushBanner } from './components/PushBanner';
import { ReceiptModal } from './components/ReceiptModal';
import { ScannerModal } from './components/ScannerModal';
import { SidebarDrawer } from './components/SidebarDrawer';
import { useApp } from './context/app-context';
import { AppProvider } from './context/AppProvider';
import { BookingScreen } from './screens/BookingScreen';
import { HomeScreen } from './screens/HomeScreen';
import { LoyaltyScreen } from './screens/LoyaltyScreen';
import { MessagesScreen } from './screens/MessagesScreen';
import { QueueScreen } from './screens/QueueScreen';
import { ServicesScreen } from './screens/ServicesScreen';
import { StoreScreen } from './screens/StoreScreen';
import type { ScreenId } from './types';

// Pantallas solo del personal: se descargan aparte, el cliente nunca las baja.
const AdminDashboardScreen = lazy(() => import('./screens/AdminDashboardScreen').then((m) => ({ default: m.AdminDashboardScreen })));
const AuditLogScreen = lazy(() => import('./screens/AuditLogScreen').then((m) => ({ default: m.AuditLogScreen })));
const CashAndOpsScreen = lazy(() => import('./screens/CashAndOpsScreen').then((m) => ({ default: m.CashAndOpsScreen })));
const ClientsScreen = lazy(() => import('./screens/ClientsScreen').then((m) => ({ default: m.ClientsScreen })));
const RatesAdminScreen = lazy(() => import('./screens/RatesAdminScreen').then((m) => ({ default: m.RatesAdminScreen })));
const RolesScreen = lazy(() => import('./screens/RolesSystemScreen').then((m) => ({ default: m.RolesScreen })));
const SystemScreen = lazy(() => import('./screens/RolesSystemScreen').then((m) => ({ default: m.SystemScreen })));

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
  dashboard: AdminDashboardScreen,
  clientes: ClientsScreen,
  tasas: RatesAdminScreen,
  roles: RolesScreen,
  sistema: SystemScreen,
  bitacora: AuditLogScreen,
  operaciones: CashAndOpsScreen,
};

const MobileShell: React.FC = () => {
  const { activeScreen } = useApp();
  const Screen = SCREENS[activeScreen];

  return (
    <div className="min-h-dvh w-full bg-[#050507] flex justify-center sm:py-4 sm:px-4">
      <PushBanner />
      <SidebarDrawer />
      <ReceiptModal />
      <ConfirmPaymentModal />
      <ScannerModal />
      <LoginModal />

      {/* Pantalla completa en teléfonos, marco de teléfono en escritorio */}
      <div className="w-full sm:max-w-[420px] min-h-dvh sm:min-h-[820px] sm:max-h-[900px] sm:rounded-[34px] sm:border sm:border-zinc-800/90 sm:shadow-[0_24px_80px_-12px_rgba(0,0,0,0.9),0_0_0_1px_rgba(220,38,38,0.12)] bg-[#09090B] flex flex-col overflow-hidden relative">
        <AppHeader />
        <main className="flex-1 overflow-y-auto no-scrollbar pb-4">
          <Suspense fallback={<ScreenFallback />}>
            <Screen key={activeScreen} />
          </Suspense>
        </main>
        <BottomNav />
      </div>
    </div>
  );
};

export function App() {
  return (
    <AppProvider>
      <MobileShell />
    </AppProvider>
  );
}

export default App;
