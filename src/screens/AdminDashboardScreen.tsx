import React, { useMemo } from 'react';
import {
  AlertTriangle,
  Bell,
  Cake,
  CalendarClock,
  Car,
  ChevronRight,
  CircleDollarSign,
  History,
  QrCode,
  RefreshCw,
  Shield,
  ShoppingBag,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { FlashMessage } from '../components/ui';
import { useApp } from '../context/app-context';
import { STAGE_LABELS } from '../data/catalog';
import { allowedScreens } from '../data/roles';
import { useFlash } from '../hooks/useFlash';
import { isBirthdayOn, yearOf } from '../lib/dates';
import { compareQueueOrder, isInBay, isInQueue } from '../lib/queue';
import {
  convertFromBrl,
  formatBrl,
  formatUsd,
  formatVes,
  getActiveUsdtBrlRate,
  getActiveVesRate,
} from '../services/currencyService';
import { pendingPayments, summarizeCash } from '../state/selectors';
import type { ScreenId } from '../types';

interface KpiProps {
  label: string;
  value: React.ReactNode;
  hint: React.ReactNode;
  icon: React.ReactNode;
  tone?: 'default' | 'danger';
  onClick?: () => void;
}

const Kpi: React.FC<KpiProps> = ({ label, value, hint, icon, tone = 'default', onClick }) => {
  const danger = tone === 'danger';
  const body = (
    <>
      <div className="flex items-center justify-between">
        <span className={`text-[11px] font-bold uppercase tracking-wider ${danger ? 'text-red-300' : 'text-zinc-400'}`}>{label}</span>
        {icon}
      </div>
      <div className={`font-display font-bold text-[26px] leading-none mt-2 ${danger ? 'text-red-400' : 'text-white'}`}>{value}</div>
      <div className={`text-[11px] mt-1.5 flex items-center justify-between ${danger ? 'text-red-200/90' : 'text-zinc-400'}`}>
        <span className="truncate">{hint}</span>
        {onClick && <ChevronRight className="w-3.5 h-3.5 text-zinc-600 shrink-0" />}
      </div>
    </>
  );
  const cls = `rounded-2xl p-3.5 text-left transition-all border ${
    danger ? 'bg-red-950/25 border-red-500/40' : 'bg-[#121216] border-zinc-800'
  } ${onClick ? (danger ? 'hover:border-red-400' : 'hover:border-red-500/40') : ''}`;
  return onClick ? (
    <button onClick={onClick} className={cls}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
};

export const AdminDashboardScreen: React.FC = () => {
  const {
    data,
    roleConfig,
    can,
    today,
    rates,
    ratesLoading,
    updateRatesNow,
    navigate,
    remindDebt,
    markReady,
    sendBirthdayGreeting,
    setPaymentBookingId,
    setScannerOpen,
  } = useApp();
  const { flash, report } = useFlash();

  const screens = useMemo(() => allowedScreens(roleConfig), [roleConfig]);
  const go = (screen: ScreenId) => (screens.has(screen) ? () => navigate(screen) : undefined);

  const { clients, bookings } = data;
  const debtors = clients.filter((c) => c.balanceOwedBrl > 0).sort((a, b) => b.balanceOwedBrl - a.balanceOwedBrl);
  const totalDebtBrl = debtors.reduce((sum, c) => sum + c.balanceOwedBrl, 0);
  const totalDebtConv = convertFromBrl(totalDebtBrl, rates);
  const birthdayClients = clients.filter((c) => isBirthdayOn(c.birthday, today));
  const thisYear = yearOf(today);

  const queue = bookings.filter((b) => isInQueue(b, today)).sort(compareQueueOrder);
  const inBay = queue.filter(isInBay);
  const waitingCount = queue.filter((b) => b.stage === 'en_espera').length;
  const todaysBookings = bookings.filter((b) => b.date === today);
  const upcoming = bookings.filter((b) => b.date > today).length;

  const unpaid = pendingPayments(bookings, today);
  const unpaidTotal = unpaid.reduce((s, b) => s + b.totalBrl, 0);
  const cashToday = summarizeCash(data.cashTransactions);
  const pendingOrders = data.storeOrders.filter((o) => o.status === 'pendiente').length;

  const canConfirm = can('canConfirmPayments');
  const canViewRates = can('canViewRates');
  const canEditRates = can('canEditRates');

  return (
    <div className="px-3.5 py-3.5 space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <span className={`px-1.5 py-0.5 rounded text-[10.5px] font-bold uppercase border ${roleConfig.badgeClass}`}>{roleConfig.label}</span>
            <span className="text-[11px] text-zinc-500">Panel de control</span>
          </div>
          <h1 className="font-display font-bold text-[21px] text-white leading-tight mt-0.5">Resumen del día</h1>
        </div>
        {canViewRates && (
          <button
            onClick={() => void updateRatesNow()}
            disabled={ratesLoading}
            aria-label="Actualizar tasas de cambio"
            className="h-9 px-2.5 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-red-500/40 text-[12px] font-bold text-zinc-200 flex items-center gap-1.5 shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-red-400 ${ratesLoading ? 'animate-spin' : ''}`} />
            Tasas
          </button>
        )}
      </div>

      <FlashMessage flash={flash} />

      {/* Cobros pendientes: el pago lo confirma el administrador y es lo único que suma sello. */}
      <section className="rounded-2xl bg-[#121216] border border-amber-500/35 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CircleDollarSign className="w-4 h-4 text-amber-300" />
            <h2 className="text-[13px] font-bold text-white">Servicios por cobrar ({unpaid.length})</h2>
          </div>
          <span className="text-[12px] font-display font-bold text-amber-300">{formatBrl(unpaidTotal)}</span>
        </div>
        {unpaid.length === 0 ? (
          <p className="text-[12px] text-zinc-400">No hay servicios pendientes de pago.</p>
        ) : (
          <div className="space-y-1.5">
            {unpaid.slice(0, 4).map((b) => (
              <div key={b.id} className="rounded-xl bg-black/35 border border-zinc-800 px-2.5 py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[12.5px] font-bold text-white truncate">
                    {b.ownerName} · {b.plate}
                  </div>
                  <div className="text-[11px] text-zinc-400 truncate">
                    {b.serviceName} · {STAGE_LABELS[b.stage].short} · {formatBrl(b.totalBrl)}
                  </div>
                </div>
                {canConfirm ? (
                  <button
                    onClick={() => setPaymentBookingId(b.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11.5px] font-bold shrink-0"
                  >
                    Confirmar pago
                  </button>
                ) : (
                  <span className="text-[10.5px] text-zinc-500 shrink-0">Lo confirma el admin</span>
                )}
              </div>
            ))}
            {unpaid.length > 4 && go('reservas') && (
              <button onClick={go('reservas')} className="text-[12px] font-semibold text-red-400">
                Ver los {unpaid.length} pendientes
              </button>
            )}
          </div>
        )}
      </section>

      <div className="grid grid-cols-2 gap-2.5">
        <Kpi
          label="Clientes"
          value={clients.length}
          hint={`${clients.filter((c) => c.tier === 'Campeón Pro').length} Campeón Pro`}
          icon={
            <div className="h-7 w-7 rounded-lg bg-sky-500/15 text-sky-400 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          }
          onClick={go('clientes')}
        />
        <Kpi
          label="Reservas hoy"
          value={todaysBookings.length}
          hint={`${upcoming} próximas`}
          icon={
            <div className="h-7 w-7 rounded-lg bg-red-600/20 text-red-400 flex items-center justify-center">
              <CalendarClock className="w-4 h-4" />
            </div>
          }
          onClick={go('reservas')}
        />
        <Kpi
          label="En bahía"
          value={<span className="text-emerald-400">{inBay.length}</span>}
          hint={`${waitingCount} en espera`}
          icon={
            <div className="h-7 w-7 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
              <Car className="w-4 h-4" />
            </div>
          }
          onClick={go('cola')}
        />
        <Kpi
          label="Morosos"
          tone="danger"
          value={debtors.length}
          hint={formatBrl(totalDebtBrl)}
          icon={
            <div className="h-7 w-7 rounded-lg bg-red-600/25 text-red-400 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </div>
          }
          onClick={go('clientes')}
        />
      </div>

      {can('canManageCash') && (
        <button
          onClick={go('operaciones')}
          className="w-full rounded-2xl bg-[#121216] border border-zinc-800 hover:border-red-500/40 p-3.5 text-left flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5">
            <Wallet className="w-5 h-5 text-emerald-400" />
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Caja abierta</div>
              <div className="font-display font-bold text-[20px] text-white leading-tight">{formatBrl(cashToday.totalBrl)}</div>
            </div>
          </div>
          <div className="text-right text-[11px] text-zinc-400">
            <div>{cashToday.count} movimientos</div>
            <div>dinero realmente cobrado</div>
          </div>
        </button>
      )}

      {canViewRates && (
        <button
          onClick={go('tasas')}
          disabled={!go('tasas')}
          className="w-full carbon-surface led-red-glow rounded-2xl border border-red-500/35 p-3.5 text-left space-y-2.5"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-red-400" />
              <span className="text-[12px] font-bold uppercase tracking-wider text-white">Tasas del día (uso interno)</span>
            </div>
            <span
              className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                rates.isLiveVes && rates.isLiveBrl ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
              }`}
            >
              {rates.isLiveVes && rates.isLiveBrl ? 'En vivo' : 'Caché / mixto'}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-black/50 border border-zinc-800 p-2">
              <div className="text-[10.5px] text-zinc-500">BRL / USDT</div>
              <div className="font-display font-bold text-[14.5px] text-emerald-400 mt-0.5">{getActiveUsdtBrlRate(rates).toFixed(4)}</div>
              <div className="text-[10.5px] text-zinc-500 truncate">{rates.brlSource}</div>
            </div>
            <div className="rounded-xl bg-black/50 border border-zinc-800 p-2">
              <div className="text-[10.5px] text-zinc-500">VES ({rates.venMode === 'oficial' ? 'BCV' : 'Paralelo'})</div>
              <div className="font-display font-bold text-[14.5px] text-white mt-0.5">{getActiveVesRate(rates).toFixed(2)}</div>
              <div className="text-[10.5px] text-zinc-500 truncate">ve.dolarapi.com</div>
            </div>
            <div className="rounded-xl bg-black/50 border border-zinc-800 p-2">
              <div className="text-[10.5px] text-zinc-500">Factor Bs.</div>
              <div className="font-display font-bold text-[14.5px] text-red-400 mt-0.5">÷ {rates.divisor}</div>
              <div className="text-[10.5px] text-zinc-500 truncate">{canEditRates ? 'Editable' : 'Lectura'}</div>
            </div>
          </div>
          <div className="text-[11px] text-zinc-400 font-mono">Bs. = (BRL ÷ {rates.divisor}) × tasa VES</div>
        </button>
      )}

      {debtors.length > 0 && can('canManageDebts') && (
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-[15px] text-white">Cobranza pendiente</h2>
            <span className="text-[11px] text-zinc-400">
              {formatUsd(totalDebtConv.usd)} · {formatVes(totalDebtConv.ves)}
            </span>
          </div>
          <div className="space-y-1.5">
            {debtors.slice(0, 3).map((cl) => (
              <div key={cl.id} className="rounded-xl bg-[#121216] border border-zinc-800 px-3 py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[12.5px] font-bold text-white truncate">{cl.name}</div>
                  <div className="text-[11px] text-zinc-400 truncate">
                    {cl.id} · {cl.plate} · vence {cl.dueDate || 'sin fecha'}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[12.5px] font-display font-bold text-red-400">{formatBrl(cl.balanceOwedBrl)}</span>
                  <button
                    onClick={() => report(remindDebt(cl.id), `Recordatorio enviado a ${cl.name}.`)}
                    aria-label={`Enviar recordatorio de pago a ${cl.name}`}
                    className="h-8 w-8 rounded-lg bg-red-600/20 border border-red-500/35 text-red-300 flex items-center justify-center"
                  >
                    <Bell className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-[15px] text-white">Vehículos en bahía</h2>
          {go('cola') && (
            <button onClick={go('cola')} className="text-[12px] font-semibold text-red-400">
              Ver cola
            </button>
          )}
        </div>
        {inBay.length === 0 ? (
          <p className="text-[12px] text-zinc-500">Ninguna bahía ocupada ahora.</p>
        ) : (
          <div className="space-y-1.5">
            {inBay.map((bk) => (
              <div key={bk.id} className="rounded-xl bg-[#121216] border border-zinc-800 px-3 py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[12.5px] font-bold text-white truncate">
                    Bahía {bk.bay ?? '—'} · {bk.vehicleModel} ({bk.plate})
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    {STAGE_LABELS[bk.stage].short} · {bk.serviceName}
                  </div>
                </div>
                {can('canManageQueue') && (
                  <button
                    onClick={() => report(markReady(bk.id), `${bk.plate} está listo. Se avisó al cliente.`)}
                    className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[11.5px] font-bold shrink-0"
                  >
                    ¡Listo!
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {birthdayClients.length > 0 && (
        <section className="rounded-2xl bg-gradient-to-r from-pink-950/35 to-[#121216] border border-pink-500/40 p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Cake className="w-4 h-4 text-pink-300" />
              <span className="text-[12.5px] font-bold text-white">Cumpleaños hoy ({birthdayClients.length})</span>
            </div>
            {data.birthdayPromo.enabled && (
              <span className="px-2 py-0.5 rounded-full bg-pink-500/20 text-[11px] font-bold text-pink-200">
                -{data.birthdayPromo.discountPercent}%
              </span>
            )}
          </div>
          <div className="space-y-1.5">
            {birthdayClients.slice(0, 3).map((cl) => {
              const greeted = cl.birthdayGreetedYear === thisYear;
              return (
                <div key={cl.id} className="flex items-center justify-between gap-2 bg-black/35 rounded-xl px-2.5 py-2 border border-pink-500/20">
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-bold text-white truncate">{cl.name}</div>
                    <div className="text-[11px] text-zinc-400">{cl.plate}</div>
                  </div>
                  {can('canManageClients') && (
                    <button
                      disabled={greeted}
                      onClick={() => report(sendBirthdayGreeting(cl.id), `Felicitación enviada a ${cl.name}.`)}
                      className="px-2.5 py-1 rounded-lg bg-pink-600 hover:bg-pink-500 disabled:bg-zinc-800 disabled:text-zinc-500 text-white text-[11.5px] font-bold shrink-0"
                    >
                      {greeted ? 'Felicitado' : 'Felicitar'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      <div className="grid grid-cols-2 gap-2">
        {go('operaciones') && (
          <button onClick={go('operaciones')} className="rounded-xl bg-[#121216] border border-red-500/35 p-3 flex items-center gap-2 text-left">
            <Wallet className="w-4 h-4 text-red-400 shrink-0" />
            <div>
              <div className="text-[12.5px] font-bold text-white">Caja y cupones</div>
              <div className="text-[11px] text-zinc-500">Turnos y alertas</div>
            </div>
          </button>
        )}
        {can('canUseScanner') && (
          <button onClick={() => setScannerOpen(true)} className="rounded-xl bg-[#121216] border border-zinc-800 p-3 flex items-center gap-2 text-left">
            <QrCode className="w-4 h-4 text-emerald-400 shrink-0" />
            <div>
              <div className="text-[12.5px] font-bold text-white">Escáner</div>
              <div className="text-[11px] text-zinc-500">ID, reserva, placa o premio</div>
            </div>
          </button>
        )}
        {go('tienda') && (
          <button onClick={go('tienda')} className="rounded-xl bg-[#121216] border border-zinc-800 p-3 flex items-center gap-2 text-left">
            <ShoppingBag className="w-4 h-4 text-amber-400 shrink-0" />
            <div>
              <div className="text-[12.5px] font-bold text-white">Tienda</div>
              <div className="text-[11px] text-zinc-500">{pendingOrders} pedidos por cobrar</div>
            </div>
          </button>
        )}
        {go('bitacora') && (
          <button onClick={go('bitacora')} className="rounded-xl bg-[#121216] border border-purple-500/35 p-3 flex items-center gap-2 text-left">
            <History className="w-4 h-4 text-purple-400 shrink-0" />
            <div>
              <div className="text-[12.5px] font-bold text-white">Bitácora</div>
              <div className="text-[11px] text-zinc-500">{data.auditLog.length} registros</div>
            </div>
          </button>
        )}
        {go('roles') && (
          <button onClick={go('roles')} className="rounded-xl bg-[#121216] border border-zinc-800 p-3 flex items-center gap-2 text-left">
            <Shield className="w-4 h-4 text-purple-400 shrink-0" />
            <div>
              <div className="text-[12.5px] font-bold text-white">Roles y PIN</div>
              <div className="text-[11px] text-zinc-500">Permisos y datos</div>
            </div>
          </button>
        )}
      </div>
    </div>
  );
};
