import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Cake,
  CalendarClock,
  Car,
  CircleDollarSign,
  DollarSign,
  Download,
  History,
  Lock,
  Percent,
  Search,
  Settings,
  Trash2,
  TrendingUp,
  User,
} from 'lucide-react';
import { EmptyState, FlashMessage } from '../components/ui';
import { useApp } from '../context/app-context';
import { ROLE_CONFIGS } from '../data/roles';
import { useFlash } from '../hooks/useFlash';
import { downloadFile, toCsv } from '../lib/csv';
import { formatDateTime, formatRelative } from '../lib/dates';
import type { AuditCategory } from '../types';

const FILTERS: Array<{ id: 'todos' | AuditCategory; label: string }> = [
  { id: 'todos', label: 'Todos' },
  { id: 'pago', label: 'Pagos' },
  { id: 'reserva', label: 'Reservas' },
  { id: 'precio', label: 'Precios' },
  { id: 'porcentaje', label: 'Porcentajes' },
  { id: 'cliente', label: 'Clientes' },
  { id: 'vehiculo', label: 'Vehículo/Placa' },
  { id: 'tasa', label: 'Tasas' },
  { id: 'cumpleanos', label: 'Cumpleaños' },
  { id: 'sistema', label: 'Sistema' },
];

const CATEGORY_ICON: Record<AuditCategory, React.ReactNode> = {
  precio: <DollarSign className="w-3.5 h-3.5 text-emerald-400" />,
  porcentaje: <Percent className="w-3.5 h-3.5 text-amber-400" />,
  cliente: <User className="w-3.5 h-3.5 text-sky-400" />,
  vehiculo: <Car className="w-3.5 h-3.5 text-red-400" />,
  tasa: <TrendingUp className="w-3.5 h-3.5 text-purple-400" />,
  cumpleanos: <Cake className="w-3.5 h-3.5 text-pink-400" />,
  sistema: <Settings className="w-3.5 h-3.5 text-zinc-300" />,
  pago: <CircleDollarSign className="w-3.5 h-3.5 text-emerald-300" />,
  reserva: <CalendarClock className="w-3.5 h-3.5 text-red-300" />,
};

const DAY_MS = 86_400_000;
const when = (iso: string) => (Date.now() - new Date(iso).getTime() < DAY_MS ? formatRelative(iso) : formatDateTime(iso));

export const AuditLogScreen: React.FC = () => {
  const { data, can, today, clearAuditLog } = useApp();
  const auditLog = data.auditLog;
  const [filter, setFilter] = useState<'todos' | AuditCategory>('todos');
  const [query, setQuery] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const { flash, report } = useFlash();

  const canClear = can('canViewSystemTools');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return auditLog.filter((entry) => {
      const fOk = filter === 'todos' || entry.category === filter;
      const qOk =
        !q ||
        entry.actorName.toLowerCase().includes(q) ||
        entry.action.toLowerCase().includes(q) ||
        entry.target.toLowerCase().includes(q) ||
        (entry.oldValue?.toLowerCase().includes(q) ?? false) ||
        (entry.newValue?.toLowerCase().includes(q) ?? false);
      return fOk && qOk;
    });
  }, [auditLog, filter, query]);

  if (!can('canViewAuditLog')) {
    return (
      <div className="p-6 text-center space-y-2">
        <Lock className="w-8 h-8 text-red-400 mx-auto" />
        <h1 className="font-display font-bold text-[17px] text-white">Acceso restringido</h1>
        <p className="text-[12.5px] text-zinc-400">La bitácora solo la ven el administrador y el desarrollador.</p>
      </div>
    );
  }

  const exportCsv = () => {
    const csv = toCsv(
      ['Fecha y hora', 'Quién', 'Rol', 'Categoría', 'Acción', 'Sobre', 'Antes', 'Después'],
      filtered.map((e) => [
        formatDateTime(e.timestamp),
        e.actorName,
        ROLE_CONFIGS[e.actorRole].shortLabel,
        e.category,
        e.action,
        e.target,
        e.oldValue ?? '',
        e.newValue ?? '',
      ])
    );
    downloadFile(`bitacora-${today}.csv`, csv, 'text/csv;charset=utf-8');
  };

  return (
    <div className="px-3.5 py-3.5 space-y-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-purple-400">
            <History className="w-3.5 h-3.5" />
            Auditoría
          </div>
          <h1 className="font-display font-bold text-[20px] text-white leading-tight mt-0.5">Bitácora de cambios</h1>
          <p className="text-[12px] text-zinc-400">{auditLog.length} registro(s): pagos, precios, clientes, tasas y accesos del personal</p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={exportCsv}
            disabled={filtered.length === 0}
            aria-label="Exportar bitácora filtrada a CSV"
            className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white disabled:opacity-40"
          >
            <Download className="w-4 h-4" />
          </button>
          {canClear && auditLog.length > 0 && (
            <button
              onClick={() => setConfirmClear(true)}
              aria-label="Vaciar bitácora"
              className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-red-400"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {confirmClear && (
        <div className="rounded-2xl bg-red-950/30 border border-red-500/40 p-3 space-y-2">
          <p className="text-[12.5px] text-zinc-200">¿Vaciar toda la bitácora? Exporta el CSV antes si lo necesitas. Quedará un registro de quién la vació.</p>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => {
                report(clearAuditLog(), 'Bitácora vaciada.');
                setConfirmClear(false);
              }}
              className="py-2 rounded-lg bg-red-600 text-white text-[12px] font-bold"
            >
              Sí, vaciar
            </button>
            <button onClick={() => setConfirmClear(false)} className="py-2 rounded-lg bg-zinc-800 text-zinc-200 text-[12px] font-bold">
              Cancelar
            </button>
          </div>
        </div>
      )}
      <FlashMessage flash={flash} />

      <div className="relative">
        <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden />
        <input
          type="search"
          aria-label="Buscar en la bitácora"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar quién, placa, servicio, precio…"
          className="w-full rounded-xl bg-zinc-900/90 border border-zinc-800 pl-9 pr-3 py-2 text-[13px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500"
        />
      </div>

      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={`px-3 py-1.5 rounded-full text-[12px] font-semibold whitespace-nowrap border transition-all ${
              filter === f.id ? 'bg-red-600 border-red-500 text-white' : 'bg-zinc-900 border-zinc-800 text-zinc-400'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="space-y-2" data-tour="audit">
        {filtered.length === 0 && <EmptyState icon={<History className="w-8 h-8" />} title="No hay registros con ese filtro" />}
        {filtered.slice(0, 150).map((entry) => {
          const actorCfg = ROLE_CONFIGS[entry.actorRole];
          return (
            <article key={entry.id} className="rounded-2xl bg-[#121216] border border-zinc-800 p-3 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0">
                  <div className="h-7 w-7 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center shrink-0 mt-0.5">
                    {CATEGORY_ICON[entry.category]}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-bold text-white leading-snug">{entry.action}</div>
                    <div className="text-[11.5px] text-zinc-400 truncate">
                      Sobre: <strong className="text-zinc-200">{entry.target}</strong>
                    </div>
                  </div>
                </div>
                <time dateTime={entry.timestamp} className="text-[11px] text-zinc-500 shrink-0">
                  {when(entry.timestamp)}
                </time>
              </div>
              {(entry.oldValue || entry.newValue) && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] bg-black/45 rounded-xl px-2.5 py-1.5 border border-zinc-800/80">
                  {entry.oldValue && <span className="text-zinc-400 line-through">{entry.oldValue}</span>}
                  {entry.oldValue && entry.newValue && <ArrowRight className="w-3 h-3 text-red-400 shrink-0" aria-label="cambió a" />}
                  {entry.newValue && <span className="font-semibold text-emerald-300">{entry.newValue}</span>}
                </div>
              )}
              <div className="flex items-center justify-between pt-0.5">
                <span className="text-[11px] text-zinc-400">
                  Por: <strong className="text-zinc-200">{entry.actorName}</strong>
                </span>
                <span className={`px-1.5 py-0.5 rounded text-[10.5px] font-bold uppercase border ${actorCfg.badgeClass}`}>{actorCfg.shortLabel}</span>
              </div>
            </article>
          );
        })}
        {filtered.length > 150 && <p className="text-[11.5px] text-zinc-500 text-center">Mostrando 150 de {filtered.length}. Exporta el CSV para ver todo.</p>}
      </div>
    </div>
  );
};
