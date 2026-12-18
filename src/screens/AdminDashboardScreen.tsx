import React from 'react';
import {
  AlertTriangle,
  Bell,
  Cake,
  CalendarClock,
  Car,
  ChevronRight,
  Database,
  History,
  QrCode,
  RefreshCw,
  Shield,
  ShoppingBag,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { isBirthdayToday, useApp } from '../context/AppContext';
import { STAGE_LABELS } from '../data/catalog';
import {
  convertFromBrl,
  formatBrl,
  formatUsd,
  formatVes,
  getActiveUsdtBrlRate,
  getActiveVesRate,
} from '../services/currencyService';

export const AdminDashboardScreen: React.FC = () => {
  const {
    roleConfig,
    clients,
    bookings,
    rates,
    ratesLoading,
    updateRatesNow,
    storeOrders,
    setActiveScreen,
    sendPaymentReminder,
    setBookingStage,
    birthdayPromo,
    sendBirthdayGreeting,
    auditLog,
    demoMode,
    setDemoMode,
    services,
    setQrModalOpen,
  } = useApp();

  const canToggleDemo = roleConfig.id === 'admin' || roleConfig.id === 'developer';

  const totalClients = clients.length;
  const delinquentClients = clients.filter((c) => c.balanceOwedBrl > 0);
  const birthdayClients = clients.filter((c) => isBirthdayToday(c.birthday));
  const totalDebtBrl = delinquentClients.reduce((sum, c) => sum + c.balanceOwedBrl, 0);
  const totalDebtConv = convertFromBrl(totalDebtBrl, rates);

  const activeCars = bookings.filter((b) => b.stage !== 'entregado');
  const inBayCount = activeCars.filter((b) => b.stage === 'en_lavado' || b.stage === 'secado_detalles').length;
  const waitingCount = activeCars.filter((b) => b.stage === 'en_espera').length;

  const activeVes = getActiveVesRate(rates);
  const activeUsdtBrl = getActiveUsdtBrlRate(rates);

  const canViewRates = roleConfig.permissions.canViewRates;

  return (
    <div className="px-3.5 py-3.5 space-y-4">
      {/* Encabezado */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase border ${roleConfig.badgeClass}`}>
              {roleConfig.label}
            </span>
            <span className="text-[10px] text-zinc-500">Panel de control</span>
          </div>
          <h1 className="font-display font-bold text-[21px] text-white leading-tight mt-0.5">
            Dashboard Multicards
          </h1>
        </div>

        {canViewRates && (
          <button
            onClick={() => void updateRatesNow()}
            disabled={ratesLoading}
            className="h-9 px-2.5 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-red-500/40 text-[10.5px] font-bold text-zinc-200 flex items-center gap-1.5 shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-red-400 ${ratesLoading ? 'animate-spin' : ''}`} />
            APIs
          </button>
        )}
      </div>

      {/* TOGGLE MODO DEMO (Admin y Developer) */}
      {canToggleDemo && (
        <section
          className={`rounded-2xl border p-3.5 flex items-center justify-between gap-3 transition-all ${
            demoMode
              ? 'bg-emerald-950/25 border-emerald-500/40'
              : 'bg-zinc-900/70 border-zinc-800'
          }`}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <div
              className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
                demoMode
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-zinc-800 text-zinc-400'
              }`}
            >
              <Database className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[12.5px] font-bold text-white leading-tight">
                Modo Demo ({services.length} servicios)
              </div>
              <p className="text-[10px] text-zinc-400 leading-snug mt-0.5">
                {demoMode
                  ? 'Activo: 20 servicios con precios y datos en todas las cards.'
                  : 'Apagado: sistema limpio sin registros de prueba.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={demoMode}
            onClick={() => setDemoMode(!demoMode)}
            className={`relative w-12 h-7 rounded-full transition-colors shrink-0 border ${
              demoMode
                ? 'bg-emerald-500 border-emerald-400'
                : 'bg-zinc-800 border-zinc-700'
            }`}
          >
            <span
              className={`block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                demoMode ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </section>
      )}

      {/* PANEL MULTICARDS PRINCIPAL */}
      <div className="grid grid-cols-2 gap-2.5">
        {/* Card 1: Clientes */}
        <button
          onClick={() => setActiveScreen('clientes')}
          className="rounded-2xl bg-[#121216] border border-zinc-800 hover:border-red-500/40 p-3.5 text-left transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Clientes</span>
            <div className="h-7 w-7 rounded-lg bg-sky-500/15 text-sky-400 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="font-display font-bold text-[26px] text-white leading-none mt-2">
            {totalClients}
          </div>
          <div className="text-[10px] text-zinc-400 mt-1.5 flex items-center justify-between">
            <span>{clients.filter((c) => c.tier === 'Campeón Pro').length} Campeón Pro</span>
            <ChevronRight className="w-3.5 h-3.5 text-zinc-600" />
          </div>
        </button>

        {/* Card 2: Reservas */}
        <button
          onClick={() => setActiveScreen('reservas')}
          className="rounded-2xl bg-[#121216] border border-zinc-800 hover:border-red-500/40 p-3.5 text-left transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Reservas</span>
            <div className="h-7 w-7 rounded-lg bg-red-600/20 text-red-400 flex items-center justify-center">
              <CalendarClock className="w-4 h-4" />
            </div>
          </div>
          <div className="font-display font-bold text-[26px] text-white leading-none mt-2">
            {bookings.length}
          </div>
          <div className="text-[10px] text-zinc-400 mt-1.5 flex items-center justify-between">
            <span>{activeCars.length} activas hoy</span>
            <ChevronRight className="w-3.5 h-3.5 text-zinc-600" />
          </div>
        </button>

        {/* Card 3: Carros en servicio */}
        <button
          onClick={() => setActiveScreen('cola')}
          className="rounded-2xl bg-[#121216] border border-zinc-800 hover:border-red-500/40 p-3.5 text-left transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              En Servicio
            </span>
            <div className="h-7 w-7 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
              <Car className="w-4 h-4" />
            </div>
          </div>
          <div className="font-display font-bold text-[26px] text-emerald-400 leading-none mt-2">
            {inBayCount}
          </div>
          <div className="text-[10px] text-zinc-400 mt-1.5 flex items-center justify-between">
            <span>{waitingCount} en espera</span>
            <ChevronRight className="w-3.5 h-3.5 text-zinc-600" />
          </div>
        </button>

        {/* Card 4: Clientes morosos */}
        <button
          onClick={() => setActiveScreen('clientes')}
          className="rounded-2xl bg-red-950/25 border border-red-500/40 hover:border-red-400 p-3.5 text-left transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-red-300">
              Morosos
            </span>
            <div className="h-7 w-7 rounded-lg bg-red-600/25 text-red-400 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="font-display font-bold text-[26px] text-red-400 leading-none mt-2">
            {delinquentClients.length}
          </div>
          <div className="text-[10px] text-red-200/90 mt-1.5 truncate font-semibold">
            {formatBrl(totalDebtBrl)}
          </div>
        </button>
      </div>

      {/* Card 5 (Full-width): TASAS DEL DÍA — EXCLUSIVA DE ADMIN / GERENTE / DEVELOPER */}
      {canViewRates && (
        <button
          onClick={() => setActiveScreen('tasas')}
          className="w-full carbon-surface led-red-glow rounded-2xl border border-red-500/35 p-3.5 text-left space-y-2.5"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-red-400" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-white">
                Tasas del Día (Uso Interno)
              </span>
            </div>
            <span
              className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                rates.isLiveVes && rates.isLiveBrl
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-amber-500/20 text-amber-300'
              }`}
            >
              {rates.isLiveVes && rates.isLiveBrl ? 'En vivo' : 'Caché / Mix'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-black/50 border border-zinc-800 p-2">
              <div className="text-[9px] text-zinc-500">BRL / USDT</div>
              <div className="font-display font-bold text-[14.5px] text-emerald-400 mt-0.5">
                {activeUsdtBrl.toFixed(4)}
              </div>
              <div className="text-[8.5px] text-zinc-500 truncate">{rates.brlSource}</div>
            </div>
            <div className="rounded-xl bg-black/50 border border-zinc-800 p-2">
              <div className="text-[9px] text-zinc-500">
                API VEN ({rates.venMode === 'oficial' ? 'BCV' : 'Par.'})
              </div>
              <div className="font-display font-bold text-[14.5px] text-white mt-0.5">
                {activeVes.toFixed(2)}
              </div>
              <div className="text-[8.5px] text-zinc-500 truncate">ve.dolarapi.com</div>
            </div>
            <div className="rounded-xl bg-black/50 border border-zinc-800 p-2">
              <div className="text-[9px] text-zinc-500">Factor Bs.</div>
              <div className="font-display font-bold text-[14.5px] text-red-400 mt-0.5">
                ÷ {rates.divisor}
              </div>
              <div className="text-[8.5px] text-zinc-500 truncate">
                {roleConfig.permissions.canEditRates ? 'Editable' : 'Lectura'}
              </div>
            </div>
          </div>

          <div className="text-[10px] text-zinc-400 flex items-center justify-between pt-0.5">
            <span className="font-mono">Bs. = (BRL ÷ {rates.divisor}) × API VEN</span>
            <span className="text-red-400 font-semibold flex items-center gap-0.5">
              Abrir <ChevronRight className="w-3 h-3" />
            </span>
          </div>
        </button>
      )}

      {/* Resumen de morosos para acción rápida */}
      {delinquentClients.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-[14.5px] text-white">
              Cobranza Pendiente
            </h2>
            <span className="text-[10px] text-zinc-400">
              {formatUsd(totalDebtConv.usd)} · {formatVes(totalDebtConv.ves)}
            </span>
          </div>
          <div className="space-y-1.5">
            {delinquentClients.slice(0, 3).map((cl) => (
              <div
                key={cl.id}
                className="rounded-xl bg-[#121216] border border-zinc-800 px-3 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-[12px] font-bold text-white truncate">{cl.name}</div>
                  <div className="text-[10px] text-zinc-400 truncate">
                    {cl.plate} · Vence {cl.dueDate || 'Pendiente'}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[12px] font-display font-bold text-red-400">
                    {formatBrl(cl.balanceOwedBrl)}
                  </span>
                  <button
                    onClick={() => sendPaymentReminder(cl.id)}
                    title="Enviar recordatorio Push"
                    className="h-7 w-7 rounded-lg bg-red-600/20 border border-red-500/35 text-red-300 flex items-center justify-center"
                  >
                    <Bell className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Carros activos con notificación rápida */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-[14.5px] text-white">Carros en Bahía</h2>
          <button
            onClick={() => setActiveScreen('cola')}
            className="text-[10.5px] font-semibold text-red-400"
          >
            Ver cola
          </button>
        </div>
        <div className="space-y-1.5">
          {activeCars.slice(0, 3).map((bk) => (
            <div
              key={bk.id}
              className="rounded-xl bg-[#121216] border border-zinc-800 px-3 py-2.5 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="text-[12px] font-bold text-white truncate">
                  {bk.vehicleModel} ({bk.plate})
                </div>
                <div className="text-[10px] text-zinc-400">
                  {STAGE_LABELS[bk.stage].short} · {bk.serviceName}
                </div>
              </div>
              <button
                onClick={() => setBookingStage(bk.id, 'listo')}
                className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[10px] font-bold shrink-0"
              >
                ¡Listo!
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Cumpleaños del día */}
      {birthdayClients.length > 0 && (
        <section className="rounded-2xl bg-gradient-to-r from-pink-950/35 to-[#121216] border border-pink-500/40 p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Cake className="w-4 h-4 text-pink-300" />
              <span className="text-[11.5px] font-bold text-white">
                Cumpleaños hoy ({birthdayClients.length})
              </span>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-pink-500/20 text-[9.5px] font-bold text-pink-200">
              -{birthdayPromo.discountPercent}% OFF
            </span>
          </div>
          <div className="space-y-1.5">
            {birthdayClients.slice(0, 2).map((cl) => (
              <div
                key={cl.id}
                className="flex items-center justify-between gap-2 bg-black/35 rounded-xl px-2.5 py-2 border border-pink-500/20"
              >
                <div className="min-w-0">
                  <div className="text-[11.5px] font-bold text-white truncate">{cl.name}</div>
                  <div className="text-[9.5px] text-zinc-400">{cl.plate}</div>
                </div>
                <button
                  onClick={() => sendBirthdayGreeting(cl.id)}
                  className="px-2.5 py-1 rounded-lg bg-pink-600 hover:bg-pink-500 text-white text-[10px] font-bold shrink-0"
                >
                  Enviar mensaje
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Accesos rápidos de gestión */}
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => setActiveScreen('operaciones')}
          className="rounded-xl bg-[#121216] border border-red-500/35 p-3 flex items-center gap-2 text-left"
        >
          <Wallet className="w-4 h-4 text-red-400 shrink-0" />
          <div>
            <div className="text-[11.5px] font-bold text-white">Caja & Cupones</div>
            <div className="text-[9.5px] text-zinc-500">Turnos y alertas</div>
          </div>
        </button>
        <button
          onClick={() => setQrModalOpen(true)}
          className="rounded-xl bg-[#121216] border border-zinc-800 p-3 flex items-center gap-2 text-left"
        >
          <QrCode className="w-4 h-4 text-emerald-400 shrink-0" />
          <div>
            <div className="text-[11.5px] font-bold text-white">Escáner QR</div>
            <div className="text-[9.5px] text-zinc-500">Cupón, sello o placa</div>
          </div>
        </button>
        <button
          onClick={() => setActiveScreen('tienda')}
          className="rounded-xl bg-[#121216] border border-zinc-800 p-3 flex items-center gap-2 text-left"
        >
          <ShoppingBag className="w-4 h-4 text-amber-400 shrink-0" />
          <div>
            <div className="text-[11.5px] font-bold text-white">Tienda</div>
            <div className="text-[9.5px] text-zinc-500">{storeOrders.length} pedidos</div>
          </div>
        </button>
        {roleConfig.permissions.canViewAuditLog ? (
          <button
            onClick={() => setActiveScreen('bitacora')}
            className="rounded-xl bg-[#121216] border border-purple-500/35 p-3 flex items-center gap-2 text-left"
          >
            <History className="w-4 h-4 text-purple-400 shrink-0" />
            <div>
              <div className="text-[11.5px] font-bold text-white">Bitácora</div>
              <div className="text-[9.5px] text-zinc-500">{auditLog.length} cambios</div>
            </div>
          </button>
        ) : (
          <button
            onClick={() => setActiveScreen('roles')}
            className="rounded-xl bg-[#121216] border border-zinc-800 p-3 flex items-center gap-2 text-left"
          >
            <Shield className="w-4 h-4 text-purple-400 shrink-0" />
            <div>
              <div className="text-[11.5px] font-bold text-white">Roles</div>
              <div className="text-[9.5px] text-zinc-500">4 niveles staff</div>
            </div>
          </button>
        )}
      </div>
    </div>
  );
};
