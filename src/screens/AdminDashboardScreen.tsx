import React, { useState } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import {
  IconBag,
  IconCalendar,
  IconCoins,
  IconDrop,
  IconGift,
  IconHistory,
  IconMegaphone,
  IconPresentation,
  IconQueue,
  IconScan,
  IconShield,
  IconTerminal,
  IconTrend,
  IconUsers,
  IconWallet,
} from '../components/icons/PremiumIcons';
import { Marquee } from '../components/Marquee';
import { FlashMessage } from '../components/ui';
import { useApp } from '../context/app-context';
import { STAGE_LABELS } from '../data/catalog';
import { useFlash } from '../hooks/useFlash';
import { isBirthdayOn } from '../lib/dates';
import { compareQueueOrder, isInBay, isInQueue } from '../lib/queue';
import { formatBrl, getActiveUsdtBrlRate } from '../services/currencyService';
import { pendingPayments, summarizeCash } from '../state/selectors';
import type { ScreenId } from '../types';

type Tone = 'red' | 'amber' | 'emerald' | 'sky' | 'purple' | 'pink' | 'zinc';
type IconType = React.ComponentType<{ className?: string }>;
type InnerModule = 'cobros' | 'premios';

const TONES: Record<Tone, string> = {
  red: 'bg-red-600/15 border-red-500/35 text-red-400',
  amber: 'bg-amber-500/15 border-amber-500/35 text-amber-300',
  emerald: 'bg-emerald-500/15 border-emerald-500/35 text-emerald-400',
  sky: 'bg-sky-500/15 border-sky-500/35 text-sky-400',
  purple: 'bg-purple-500/15 border-purple-500/35 text-purple-300',
  pink: 'bg-pink-500/15 border-pink-500/35 text-pink-300',
  zinc: 'bg-zinc-800 border-zinc-700 text-zinc-300',
};

interface ModuleRow {
  id: string;
  title: string;
  status: string;
  icon: IconType;
  tone: Tone;
  badge?: number;
  open: () => void;
}

const Row: React.FC<{ row: ModuleRow }> = ({ row }) => {
  const Icon = row.icon;
  return (
    <button
      onClick={row.open}
      className="w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-white/[0.03] active:bg-white/[0.05] transition-colors"
    >
      <span className={`h-9 w-9 rounded-xl border flex items-center justify-center shrink-0 ${TONES[row.tone]}`}>
        <Icon className="w-[19px] h-[19px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-bold text-white leading-tight">{row.title}</span>
        <Marquee className="text-[11.5px] text-zinc-400 mt-0.5">{row.status}</Marquee>
      </span>
      {row.badge ? (
        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
          {row.badge > 99 ? '99+' : row.badge}
        </span>
      ) : (
        <ChevronRight className="w-4 h-4 text-zinc-600 shrink-0" />
      )}
    </button>
  );
};

const Section: React.FC<{ title: string; rows: ModuleRow[] }> = ({ title, rows }) =>
  rows.length === 0 ? null : (
    <section>
      <h2 className="px-1 mb-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-zinc-500">{title}</h2>
      <div className="rounded-2xl bg-[#121216] border border-zinc-800 divide-y divide-zinc-800/80 overflow-hidden">
        {rows.map((r) => (
          <Row key={r.id} row={r} />
        ))}
      </div>
    </section>
  );

/** Encabezado de un módulo interno del panel, con regreso y submódulos. */
const ModuleHeader: React.FC<{
  title: string;
  onBack: () => void;
  tabs?: Array<{ id: string; label: string }>;
  tab?: string;
  onTab?: (id: string) => void;
}> = ({ title, onBack, tabs, tab, onTab }) => (
  <div className="space-y-2.5">
    <div className="flex items-center gap-2">
      <button
        onClick={onBack}
        className="h-9 px-2.5 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-red-500/40 text-[12px] font-bold text-zinc-200 flex items-center gap-1"
      >
        <ArrowLeft className="w-4 h-4" />
        Panel
      </button>
      <h1 className="font-display font-bold text-[19px] text-white leading-tight">{title}</h1>
    </div>
    {tabs && (
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => onTab?.(t.id)}
            className={`px-3 py-1.5 rounded-full text-[12px] font-bold border whitespace-nowrap ${
              tab === t.id ? 'bg-red-600 border-red-500 text-white' : 'bg-zinc-900 border-zinc-800 text-zinc-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
    )}
  </div>
);

/** Módulo «Cobros»: servicios y pedidos de tienda pendientes de pago. */
const CobrosModule: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { data, today, can, setPaymentBookingId, navigate, screens } = useApp();
  const [tab, setTab] = useState('servicios');
  const unpaid = pendingPayments(data.bookings, today);
  const orders = data.storeOrders.filter((o) => o.status === 'pendiente');
  const canConfirm = can('canConfirmPayments');

  return (
    <div className="px-3.5 py-3.5 space-y-3">
      <ModuleHeader
        title="Cobros"
        onBack={onBack}
        tabs={[
          { id: 'servicios', label: `Servicios (${unpaid.length})` },
          { id: 'tienda', label: `Tienda (${orders.length})` },
        ]}
        tab={tab}
        onTab={setTab}
      />
      {tab === 'servicios' ? (
        <div className="space-y-1.5">
          {unpaid.length === 0 && <p className="text-[12.5px] text-zinc-400 px-1">No hay servicios pendientes de pago.</p>}
          {unpaid.map((b) => (
            <div key={b.id} className="rounded-xl bg-[#121216] border border-zinc-800 px-3 py-2.5 flex items-center justify-between gap-2">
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
          <p className="text-[11px] text-zinc-500 px-1 pt-1">Confirmar el pago de un servicio es lo único que suma un sello a la tarjeta del cliente.</p>
        </div>
      ) : (
        <div className="space-y-1.5">
          {orders.length === 0 && <p className="text-[12.5px] text-zinc-400 px-1">No hay pedidos de tienda por cobrar.</p>}
          {orders.map((o) => (
            <div key={o.id} className="rounded-xl bg-[#121216] border border-zinc-800 px-3 py-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[12.5px] font-bold text-white truncate">
                  {o.customerName} · {o.id}
                </div>
                <div className="text-[11px] text-zinc-400 truncate">{o.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}</div>
              </div>
              <span className="text-[12.5px] font-display font-bold text-amber-300 shrink-0">{formatBrl(o.totalBrl)}</span>
            </div>
          ))}
          {orders.length > 0 && screens.has('tienda') && (
            <button onClick={() => navigate('tienda')} className="w-full py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-[12.5px] font-bold text-zinc-100">
              Cobrar en Tienda
            </button>
          )}
        </div>
      )}
    </div>
  );
};

/** Módulo «Premios»: la función se enciende o apaga para todo el negocio. */
const PremiosModule: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { data, setRewardsEnabled, navigate } = useApp();
  const { flash, report } = useFlash();
  const on = data.features.rewards;

  return (
    <div className="px-3.5 py-3.5 space-y-3">
      <ModuleHeader title="Premios" onBack={onBack} />
      <div className="rounded-2xl bg-[#121216] border border-zinc-800 p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 ${TONES[on ? 'pink' : 'zinc']}`}>
              <IconGift className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="text-[13.5px] font-bold text-white">Canje de premios</div>
              <div className={`text-[11.5px] font-semibold ${on ? 'text-emerald-400' : 'text-zinc-500'}`}>{on ? 'Encendido' : 'Apagado'}</div>
            </div>
          </div>
          <button
            role="switch"
            aria-checked={on}
            aria-label="Encender o apagar los premios"
            onClick={() => report(setRewardsEnabled(!on), on ? 'Premios apagados.' : 'Premios encendidos.')}
            className={`relative h-7 w-12 rounded-full border transition-colors shrink-0 ${on ? 'bg-emerald-600 border-emerald-500' : 'bg-zinc-800 border-zinc-700'}`}
          >
            <span className={`absolute top-0.5 h-[22px] w-[22px] rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
          </button>
        </div>
        <p className="text-[12px] text-zinc-400 leading-snug">
          {on
            ? 'Los clientes ven la pantalla «Premios» y pueden canjear sus puntos. Los códigos se validan con el escáner.'
            : 'Mientras esté apagado, los clientes no ven puntos ni premios. La tarjeta de sellos (10 sellos = 1 lavado gratis) sigue funcionando igual.'}
        </p>
        {on && (
          <button onClick={() => navigate('fidelidad')} className="w-full py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-[12.5px] font-bold text-zinc-100">
            Ver premios
          </button>
        )}
        <FlashMessage flash={flash} />
      </div>
    </div>
  );
};

/**
 * Panel del personal: cinta con los datos del día, cobros pendientes y los
 * módulos del rol agrupados. Cada módulo abre su pantalla con submódulos.
 */
export const AdminDashboardScreen: React.FC = () => {
  const { data, roleConfig, can, today, rates, navigate, screens, setScannerOpen, startPresentation, presentation } = useApp();
  const [inner, setInner] = useState<InnerModule | null>(null);

  if (inner === 'cobros') return <CobrosModule onBack={() => setInner(null)} />;
  if (inner === 'premios') return <PremiosModule onBack={() => setInner(null)} />;

  const { clients, bookings } = data;
  const debtors = clients.filter((c) => c.balanceOwedBrl > 0);
  const totalDebtBrl = debtors.reduce((sum, c) => sum + c.balanceOwedBrl, 0);
  const birthdays = clients.filter((c) => isBirthdayOn(c.birthday, today)).length;
  const queue = bookings.filter((b) => isInQueue(b, today)).sort(compareQueueOrder);
  const inBay = queue.filter(isInBay).length;
  const waiting = queue.filter((b) => b.stage === 'en_espera').length;
  const ready = queue.filter((b) => b.stage === 'listo').length;
  const todays = bookings.filter((b) => b.date === today).length;
  const unpaid = pendingPayments(bookings, today);
  const unpaidTotal = unpaid.reduce((s, b) => s + b.totalBrl, 0);
  const cash = summarizeCash(data.cashTransactions);
  const pendingOrders = data.storeOrders.filter((o) => o.status === 'pendiente').length;
  const lowStock = data.products.filter((p) => p.active && p.stock <= 3).length;

  const go = (screen: ScreenId) => () => navigate(screen);
  /** «1 pedido», «3 pedidos». */
  const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
  const has = (screen: ScreenId) => screens.has(screen);

  // Cinta de datos del día (cada quien ve lo que su rol permite).
  const ticker: Array<{ text: string; tone: string }> = [
    ...(can('canManageCash') ? [{ text: `Caja ${formatBrl(cash.totalBrl)}`, tone: 'bg-emerald-400' }] : []),
    ...(can('canViewDashboard') ? [{ text: `${unpaid.length} por cobrar · ${formatBrl(unpaidTotal)}`, tone: 'bg-amber-400' }] : []),
    { text: `${inBay} en bahía`, tone: 'bg-red-500' },
    { text: `${waiting} en espera`, tone: 'bg-zinc-300' },
    ...(ready > 0 ? [{ text: `${n(ready, 'listo', 'listos')} para entregar`, tone: 'bg-emerald-400' }] : []),
    { text: `${n(todays, 'reserva', 'reservas')} hoy`, tone: 'bg-sky-400' },
    ...(can('canManageDebts') && debtors.length > 0 ? [{ text: `${n(debtors.length, 'moroso', 'morosos')} · ${formatBrl(totalDebtBrl)}`, tone: 'bg-red-500' }] : []),
    ...(can('canDispatchStore') ? [{ text: `${n(pendingOrders, 'pedido', 'pedidos')} de tienda`, tone: 'bg-amber-400' }] : []),
    ...(can('canManageClients') && birthdays > 0 ? [{ text: `${birthdays} cumpleaños hoy`, tone: 'bg-pink-400' }] : []),
    ...(can('canViewRates') ? [{ text: `Dólar BRL: R$ ${getActiveUsdtBrlRate(rates).toFixed(2)}`, tone: 'bg-zinc-300' }] : []),
  ];

  const operacion: ModuleRow[] = [
    ...(can('canConfirmPayments')
      ? [{ id: 'cobros', title: 'Cobros', status: unpaid.length || pendingOrders ? `${n(unpaid.length, 'servicio', 'servicios')} · ${formatBrl(unpaidTotal)} · ${n(pendingOrders, 'pedido', 'pedidos')} de tienda` : 'Todo cobrado', icon: IconCoins, tone: 'amber' as Tone, badge: unpaid.length, open: () => setInner('cobros') }]
      : []),
    ...(has('cola') && can('canManageQueue')
      ? [{ id: 'cola', title: 'Cola y bahías', status: `${inBay} en bahía · ${waiting} en espera · ${n(ready, 'listo', 'listos')}`, icon: IconQueue, tone: 'red' as Tone, open: go('cola') }]
      : []),
    ...(has('reservas') ? [{ id: 'reservas', title: roleConfig.id === 'operador' ? 'Turnos del día' : 'Reservas', status: `${todays} hoy · ${n(bookings.filter((b) => b.date > today).length, 'próxima', 'próximas')}`, icon: IconCalendar, tone: 'sky' as Tone, open: go('reservas') }] : []),
    ...(has('tienda') && (can('canDispatchStore') || can('canManageStore'))
      ? [{ id: 'tienda', title: 'Tienda', status: `${n(pendingOrders, 'pedido', 'pedidos')} por despachar${lowStock ? ` · ${n(lowStock, 'producto', 'productos')} con poco stock` : ''}`, icon: IconBag, tone: 'amber' as Tone, badge: pendingOrders, open: go('tienda') }]
      : []),
    ...(can('canUseScanner') ? [{ id: 'escaner', title: 'Escáner', status: 'ID de miembro, reserva, placa, cupón o premio', icon: IconScan, tone: 'emerald' as Tone, open: () => setScannerOpen(true) }] : []),
  ];

  const negocio: ModuleRow[] = [
    ...(has('operaciones')
      ? [{ id: 'operaciones', title: can('canManageCash') ? 'Caja, cupones y turnos' : 'Asistencia', status: can('canManageCash') ? `Caja ${formatBrl(cash.totalBrl)} · ${n(cash.count, 'movimiento', 'movimientos')} · cupones, turnos y alertas` : 'Entrada y salida del personal', icon: IconWallet, tone: 'emerald' as Tone, open: go('operaciones') }]
      : []),
    ...(has('clientes') ? [{ id: 'clientes', title: 'Clientes', status: `${n(clients.length, 'cliente', 'clientes')} · ${n(debtors.length, 'moroso', 'morosos')}${birthdays ? ` · ${birthdays} cumpleaños hoy` : ''}`, icon: IconUsers, tone: 'sky' as Tone, open: go('clientes') }] : []),
    ...(has('tasas') ? [{ id: 'tasas', title: 'Tasas del día', status: `Dólar BRL: R$ ${getActiveUsdtBrlRate(rates).toFixed(4)} · Factor Bs. ÷ ${rates.divisor} · ${rates.isLiveBrl && rates.isLiveVes ? 'en vivo' : 'respaldo guardado'}`, icon: IconTrend, tone: 'red' as Tone, open: go('tasas') }] : []),
    ...(has('servicios') && can('canEditServices') ? [{ id: 'servicios', title: 'Servicios y precios', status: `${data.services.length} servicios en el menú`, icon: IconDrop, tone: 'zinc' as Tone, open: go('servicios') }] : []),
  ];

  const marketing: ModuleRow[] = [
    ...(has('avisos') ? [{ id: 'avisos', title: 'Avisos emergentes', status: `${data.overlays.length} de 3 publicados`, icon: IconMegaphone, tone: 'red' as Tone, open: go('avisos') }] : []),
    ...(can('canManageRewards') ? [{ id: 'premios', title: 'Premios', status: data.features.rewards ? 'Encendido · canje de puntos activo' : 'Apagado · los clientes no ven premios', icon: IconGift, tone: (data.features.rewards ? 'pink' : 'zinc') as Tone, open: () => setInner('premios') }] : []),
  ];

  const control: ModuleRow[] = [
    ...(has('bitacora') ? [{ id: 'bitacora', title: 'Bitácora', status: `${n(data.auditLog.length, 'registro', 'registros')} · quién hizo qué y cuándo`, icon: IconHistory, tone: 'purple' as Tone, open: go('bitacora') }] : []),
    ...(has('roles') ? [{ id: 'roles', title: 'Roles y PIN', status: 'Permisos de cada rol y claves del personal', icon: IconShield, tone: 'purple' as Tone, open: go('roles') }] : []),
    ...(has('sistema') ? [{ id: 'sistema', title: 'Sistema', status: 'Diagnóstico, Service Worker, respaldo y ajustes técnicos', icon: IconTerminal, tone: 'zinc' as Tone, open: go('sistema') }] : []),
    ...(!presentation ? [{ id: 'presentacion', title: 'Presentación guiada', status: 'Recorre la app paso a paso con datos de ejemplo', icon: IconPresentation, tone: 'red' as Tone, open: startPresentation }] : []),
  ];

  return (
    <div className="px-3.5 py-3.5 space-y-4">
      <div className="flex items-end justify-between gap-2 px-0.5">
        <h1 className="font-display font-bold text-[22px] text-white leading-tight">Panel</h1>
        <span className="text-[11.5px] text-zinc-500 pb-1 capitalize">
          {new Date(`${today}T12:00:00`).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'short' })}
        </span>
      </div>

      {/* Cinta de datos del día */}
      <div className="rounded-xl bg-black/50 border border-zinc-800 px-3 py-2" aria-label="Resumen del día">
        <Marquee always className="text-[12px] font-semibold text-zinc-200">
          {ticker.map((t, i) => (
            <span key={i} className="inline-flex items-center gap-1.5 mr-5">
              <span className={`h-1.5 w-1.5 rounded-full ${t.tone}`} />
              {t.text}
            </span>
          ))}
        </Marquee>
      </div>

      {can('canConfirmPayments') && unpaid.length > 0 && (
        <button
          onClick={() => setInner('cobros')}
          data-tour="pending-payments"
          className="w-full rounded-2xl bg-gradient-to-r from-amber-500/15 via-amber-500/5 to-transparent border border-amber-500/40 px-3 py-2.5 flex items-center gap-3 text-left"
        >
          <span className="h-9 w-9 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-300 flex items-center justify-center shrink-0">
            <IconCoins className="w-5 h-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-bold text-white">
              {unpaid.length} servicio{unpaid.length === 1 ? '' : 's'} por cobrar · {formatBrl(unpaidTotal)}
            </span>
            <Marquee className="text-[11.5px] text-amber-200/80 mt-0.5">
              {unpaid.map((b) => `${b.ownerName} ${formatBrl(b.totalBrl)}`).join('  ·  ')}
            </Marquee>
          </span>
          <span className="px-2.5 py-1.5 rounded-lg bg-amber-500 text-black text-[11.5px] font-bold shrink-0">Cobrar</span>
        </button>
      )}

      <div className="space-y-4" data-tour="panel-modules">
        <Section title="Operación del día" rows={operacion} />
        <Section title="Negocio" rows={negocio} />
        <Section title="Marketing" rows={marketing} />
        <Section title="Control" rows={control} />
      </div>
    </div>
  );
};
