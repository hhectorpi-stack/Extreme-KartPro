import React from 'react';
import { AppHeader } from './components/AppHeader';
import { BottomNav } from './components/BottomNav';
import { LoginModal } from './components/LoginModal';
import { PushBanner } from './components/PushBanner';
import { QrScannerModal } from './components/QrScannerModal';
import { ReceiptModal } from './components/ReceiptModal';
import { SidebarDrawer } from './components/SidebarDrawer';
import { AppProvider, useApp } from './context/AppContext';
import { AdminDashboardScreen } from './screens/AdminDashboardScreen';
import { AuditLogScreen } from './screens/AuditLogScreen';
import { BookingScreen } from './screens/BookingScreen';
import { CashAndOpsScreen } from './screens/CashAndOpsScreen';
import { ClientsScreen } from './screens/ClientsScreen';
import { HomeScreen } from './screens/HomeScreen';
import { LoyaltyScreen } from './screens/LoyaltyScreen';
import { MessagesScreen } from './screens/MessagesScreen';
import { QueueScreen } from './screens/QueueScreen';
import { RatesAdminScreen } from './screens/RatesAdminScreen';
import { RolesScreen, SystemScreen } from './screens/RolesSystemScreen';
import { ServicesScreen } from './screens/ServicesScreen';
import { StoreScreen } from './screens/StoreScreen';

const MobileShell: React.FC = () => {
  const { activeScreen } = useApp();

  return (
    <div className="min-h-dvh w-full bg-[#050507] flex justify-center sm:py-4 sm:px-4">
      <PushBanner />
      <SidebarDrawer />
      <ReceiptModal />
      <QrScannerModal />
      <LoginModal />

      {/* Contenedor móvil: pantalla completa en teléfonos, marco elegante en escritorio */}
      <div className="w-full sm:max-w-[420px] min-h-dvh sm:min-h-[820px] sm:max-h-[900px] sm:rounded-[34px] sm:border sm:border-zinc-800/90 sm:shadow-[0_24px_80px_-12px_rgba(0,0,0,0.9),0_0_0_1px_rgba(220,38,38,0.12)] bg-[#09090B] flex flex-col overflow-hidden relative">
        <AppHeader />

        <main className="flex-1 overflow-y-auto no-scrollbar pb-4">
          {activeScreen === 'inicio' && <HomeScreen />}
          {activeScreen === 'servicios' && <ServicesScreen />}
          {activeScreen === 'reservas' && <BookingScreen />}
          {activeScreen === 'fidelidad' && <LoyaltyScreen />}
          {activeScreen === 'mensajes' && <MessagesScreen />}
          {activeScreen === 'cola' && <QueueScreen />}
          {activeScreen === 'tienda' && <StoreScreen />}
          {activeScreen === 'dashboard' && <AdminDashboardScreen />}
          {activeScreen === 'clientes' && <ClientsScreen />}
          {activeScreen === 'tasas' && <RatesAdminScreen />}
          {activeScreen === 'roles' && <RolesScreen />}
          {activeScreen === 'sistema' && <SystemScreen />}
          {activeScreen === 'bitacora' && <AuditLogScreen />}
          {activeScreen === 'operaciones' && <CashAndOpsScreen />}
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
