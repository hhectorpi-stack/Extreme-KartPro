import React from 'react';
import { UserCheck } from 'lucide-react';
import { IconBag, IconCalendar, IconCoins, IconQueue, IconScan, IconUsers, IconWallet } from '../../components/icons/PremiumIcons';
import { Marquee } from '../../components/Marquee';
import { useApp } from '../../context/app-context';
import { isBirthdayOn } from '../../lib/dates';
import { isInBay, isInQueue } from '../../lib/queue';
import { formatBrl, getActiveUsdtBrlRate } from '../../services/currencyService';
import { pendingPayments, summarizeCash } from '../../state/selectors';
import type { PanelTab } from './PanelScreen';

type IconType = React.ComponentType<{ className?: string }>;

/** «1 pedido», «3 pedidos». */
const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

interface Tile {
  id: string;
  title: string;
  value: string;
  detail: string;
  icon: IconType;
  tone: string;
  /** Barra repartida: de qué está hecho el número. */
  parts: Array<{ value: number; color: string }>;
  open: () => void;
}

const TileCard: React.FC<{ tile: Tile; wide: boolean }> = ({ tile, wide }) => {
  const Icon = tile.icon;
  const total = tile.parts.reduce((s, p) => s + p.value, 0);
  return (
    <button
      onClick={tile.open}
      className={`rounded-2xl bg-[#121216] border border-zinc-800 hover:border-zinc-600 active:scale-[0.98] transition-all p-3.5 text-left min-w-0 ${wide ? 'col-span-2' : ''}`}
    >
      <span className="flex items-center gap-1.5 text-[12px] font-semibold text-zinc-400">
        <Icon className={`w-[18px] h-[18px] shrink-0 ${tile.tone}`} />
        <span className="truncate">{tile.title}</span>
      </span>
      <span className="block font-display font-bold text-[22px] text-white leading-none mt-2 truncate">{tile.value}</span>
      <span className="flex h-1 rounded-full overflow-hidden bg-zinc-800 mt-2.5" aria-hidden="true">
        {total > 0 && tile.parts.map((p, i) => <span key={i} className={p.color} style={{ width: `${(p.value / total) * 100}%` }} />)}
      </span>
      <span className="block text-[11.5px] text-zinc-400 mt-1.5 truncate">{tile.detail}</span>
    </button>
  );
};

/** Lo primero que ve el equipo: lo que falta por cobrar y cuatro números del día que llevan a su módulo. */
export const ResumenTab: React.FC<{ openTab: (tab: PanelTab) => void }> = ({ openTab }) => {
  const { data, can, today, rates, navigate, screens, setScannerOpen, webPanel } = useApp();
  const { clients, bookings } = data;

  const queue = bookings.filter((b) => isInQueue(b, today));
  const inBay = queue.filter(isInBay).length;
  const waiting = queue.filter((b) => b.stage === 'en_espera').length;
  const ready = queue.filter((b) => b.stage === 'listo').length;
  const todays = bookings.filter((b) => b.date === today);
  const done = todays.filter((b) => b.stage === 'entregado').length;
  const upcoming = bookings.filter((b) => b.date > today).length;
  const debtors = clients.filter((c) => c.balanceOwedBrl > 0);
  const birthdays = clients.filter((c) => isBirthdayOn(c.birthday, today)).length;
  const unpaid = pendingPayments(bookings, today);
  const unpaidTotal = unpaid.reduce((s, b) => s + b.totalBrl, 0);
  const cash = summarizeCash(data.cashTransactions);
  const orders = data.storeOrders.filter((o) => o.status === 'pendiente').length;
  const dispatched = data.storeOrders.length - orders;

  const tiles: Tile[] = [
    ...(can('canManageCash')
      ? [
          {
            id: 'caja',
            title: 'Caja de hoy',
            value: formatBrl(cash.totalBrl),
            detail: n(cash.count, 'movimiento', 'movimientos'),
            icon: IconWallet,
            tone: 'text-emerald-400',
            parts: [
              { value: cash.byType.servicio, color: 'bg-emerald-500' },
              { value: cash.byType.tienda, color: 'bg-amber-400' },
              { value: cash.byType.abono, color: 'bg-sky-500' },
            ],
            open: () => (webPanel ? navigate('operaciones') : openTab('caja')),
          },
        ]
      : []),
    {
      id: 'cola',
      title: 'En la cola',
      value: String(queue.length),
      detail: `${inBay} en bahía · ${waiting} en espera`,
      icon: IconQueue,
      tone: 'text-red-400',
      parts: [
        { value: inBay, color: 'bg-red-500' },
        { value: waiting, color: 'bg-zinc-500' },
        { value: ready, color: 'bg-emerald-500' },
      ],
      open: () => navigate('cola'),
    },
    {
      id: 'reservas',
      title: 'Reservas hoy',
      value: String(todays.length),
      detail: `${n(done, 'entregada', 'entregadas')} · ${n(upcoming, 'próxima', 'próximas')}`,
      icon: IconCalendar,
      tone: 'text-sky-400',
      parts: [
        { value: done, color: 'bg-sky-500' },
        { value: todays.length - done, color: 'bg-zinc-600' },
      ],
      open: () => navigate('reservas'),
    },
    ...(screens.has('clientes')
      ? [
          {
            id: 'clientes',
            title: 'Clientes',
            value: String(clients.length),
            detail: debtors.length ? n(debtors.length, 'moroso', 'morosos') : 'Todos al día',
            icon: IconUsers,
            tone: 'text-sky-400',
            parts: [
              { value: clients.length - debtors.length, color: 'bg-emerald-500' },
              { value: debtors.length, color: 'bg-red-500' },
            ],
            open: () => navigate('clientes'),
          },
        ]
      : [
          {
            id: 'tienda',
            title: 'Pedidos de tienda',
            value: String(orders),
            detail: orders ? 'Por entregar' : 'Todo entregado',
            icon: IconBag,
            tone: 'text-amber-300',
            parts: [
              { value: dispatched, color: 'bg-emerald-500' },
              { value: orders, color: 'bg-amber-400' },
            ],
            open: () => navigate('tienda'),
          },
        ]),
  ];

  // Lo que no está en las tarjetas, en una sola línea que se desliza.
  const ticker = [
    ...(ready > 0 ? [{ text: `${n(ready, 'vehículo listo', 'vehículos listos')} para entregar`, dot: 'bg-emerald-400' }] : []),
    ...(can('canDispatchStore') && screens.has('clientes') && orders > 0 ? [{ text: `${n(orders, 'pedido', 'pedidos')} de tienda por entregar`, dot: 'bg-amber-400' }] : []),
    ...(can('canManageDebts') && debtors.length > 0 ? [{ text: `Te deben ${formatBrl(debtors.reduce((s, c) => s + c.balanceOwedBrl, 0))}`, dot: 'bg-red-500' }] : []),
    ...(can('canManageClients') && birthdays > 0 ? [{ text: `${n(birthdays, 'cliente cumple', 'clientes cumplen')} años hoy`, dot: 'bg-pink-400' }] : []),
    ...(can('canViewRates') ? [{ text: `Dólar BRL: ${formatBrl(getActiveUsdtBrlRate(rates))}`, dot: 'bg-zinc-300' }] : []),
  ];

  const quick: Array<{ id: string; label: string; icon: IconType; open: () => void }> = [
    ...(can('canUseScanner') ? [{ id: 'escaner', label: 'Escanear', icon: IconScan, open: () => setScannerOpen(true) }] : []),
    ...(screens.has('tienda') ? [{ id: 'tienda', label: 'Vender', icon: IconBag, open: () => navigate('tienda') }] : []),
    ...(screens.has('operaciones') ? [{ id: 'asistencia', label: 'Asistencia', icon: UserCheck, open: () => navigate('operaciones') }] : []),
  ];

  return (
    <div className="space-y-3">
      {can('canConfirmPayments') && unpaid.length > 0 && (
        <button
          onClick={() => openTab('cobros')}
          data-tour="pending-payments"
          className="w-full rounded-2xl bg-gradient-to-r from-amber-500/15 via-amber-500/5 to-transparent border border-amber-500/40 px-3.5 py-3 flex items-center gap-3 text-left"
        >
          <IconCoins className="w-6 h-6 text-amber-300 shrink-0" />
          <span className="min-w-0 flex-1">
            <span className="block text-[14px] font-bold text-white">Por cobrar: <span className="whitespace-nowrap">{formatBrl(unpaidTotal)}</span></span>
            <Marquee className="text-[12px] text-amber-200/80 mt-0.5">{unpaid.map((b) => `${b.ownerName} ${formatBrl(b.totalBrl)}`).join('  ·  ')}</Marquee>
          </span>
          <span className="px-3 h-9 rounded-xl bg-amber-500 text-black text-[12.5px] font-bold shrink-0 flex items-center">Cobrar</span>
        </button>
      )}

      <div className={`grid gap-2.5 ${webPanel ? 'grid-cols-4' : 'grid-cols-2'}`} data-tour="panel-summary">
        {tiles.map((t, i) => (
          <TileCard key={t.id} tile={t} wide={!webPanel && tiles.length % 2 === 1 && i === tiles.length - 1} />
        ))}
      </div>

      {ticker.length > 0 && (
        <div className="rounded-xl bg-black/50 border border-zinc-800 px-3 py-2.5" aria-label="Novedades del día">
          <Marquee className="text-[12px] font-semibold text-zinc-200">
            {ticker.map((t) => (
              <span key={t.text} className="inline-flex items-center gap-1.5 mr-5">
                <span className={`h-1.5 w-1.5 rounded-full ${t.dot}`} />
                {t.text}
              </span>
            ))}
          </Marquee>
        </div>
      )}

      {!webPanel && (
        <div className="grid gap-2.5" style={{ gridTemplateColumns: `repeat(${quick.length}, minmax(0, 1fr))` }}>
          {quick.map(({ id, label, icon: Icon, open }) => (
            <button
              key={id}
              onClick={open}
              className="h-[68px] rounded-2xl bg-zinc-900 border border-zinc-800 hover:border-red-500/45 active:scale-[0.97] transition-all flex flex-col items-center justify-center gap-1.5 text-[12.5px] font-bold text-zinc-100"
            >
              <Icon className="w-[22px] h-[22px] text-red-400" />
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
