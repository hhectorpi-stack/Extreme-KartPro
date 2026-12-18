import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Cake,
  Car,
  DollarSign,
  History,
  Lock,
  Percent,
  Search,
  Trash2,
  TrendingUp,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ROLE_CONFIGS } from '../data/roles';
import type { AuditCategory } from '../types';

const FILTERS: Array<{ id: 'todos' | AuditCategory; label: string }> = [
  { id: 'todos', label: 'Todos' },
  { id: 'precio', label: 'Precios' },
  { id: 'porcentaje', label: 'Porcentajes' },
  { id: 'cliente', label: 'Nombres' },
  { id: 'vehiculo', label: 'Vehículo/Placa' },
  { id: 'tasa', label: 'Tasas' },
  { id: 'cumpleanos', label: 'Cumpleaños' },
];

function formatWhen(iso: string): string {
  const diffMin = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (diffMin < 1) return 'Hace un momento';
  if (diffMin < 60) return `Hace ${diffMin} min`;
  const h = Math.floor(diffMin / 60);
  if (h < 24) return `Hace ${h} h`;
  return new Date(iso).toLocaleString('es-VE', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function categoryIcon(cat: AuditCategory) {
  switch (cat) {
    case 'precio':
      return <DollarSign className="w-3.5 h-3.5 text-emerald-400" />;
    case 'porcentaje':
      return <Percent className="w-3.5 h-3.5 text-amber-400" />;
    case 'cliente':
      return <User className="w-3.5 h-3.5 text-sky-400" />;
    case 'vehiculo':
      return <Car className="w-3.5 h-3.5 text-red-400" />;
    case 'tasa':
      return <TrendingUp className="w-3.5 h-3.5 text-purple-400" />;
    case 'cumpleanos':
      return <Cake className="w-3.5 h-3.5 text-pink-400" />;
    default:
      return <History className="w-3.5 h-3.5 text-zinc-400" />;
  }
}

export const AuditLogScreen: React.FC = () => {
  const { auditLog, roleConfig, clearAuditLog } = useApp();
  const [filter, setFilter] = useState<'todos' | AuditCategory>('todos');
  const [query, setQuery] = useState('');

  const canView = roleConfig.permissions.canViewAuditLog;
  const isDev = roleConfig.id === 'developer';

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

  if (!canView) {
    return (
      <div className="p-6 text-center space-y-2">
        <Lock className="w-8 h-8 text-red-400 mx-auto" />
        <h1 className="font-display font-bold text-[17px] text-white">Acceso restringido</h1>
        <p className="text-[12px] text-zinc-400">
          El historial en bitácora solo es visible para <strong>Admin</strong> y{' '}
          <strong>Developer</strong>.
        </p>
      </div>
    );
  }

  return (
    <div className="px-3.5 py-3.5 space-y-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-purple-400">
            <History className="w-3.5 h-3.5" />
            Solo Admin & Developer
          </div>
          <h1 className="font-display font-bold text-[20px] text-white leading-tight mt-0.5">
            Bitácora de Cambios
          </h1>
          <p className="text-[11px] text-zinc-400">
            {auditLog.length} registro(s) de auditoría (precios, %, nombres, placas y vehículos)
          </p>
        </div>

        {isDev && auditLog.length > 0 && (
          <button
            onClick={clearAuditLog}
            title="Limpiar bitácora demo"
            className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-red-400 shrink-0"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Buscador */}
      <div className="relative">
        <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar quién, placa, servicio, precio..."
          className="w-full rounded-xl bg-zinc-900/90 border border-zinc-800 pl-9 pr-3 py-2 text-[12.5px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500"
        />
      </div>

      {/* Filtros */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className={`px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap border transition-all ${
              filter === f.id
                ? 'bg-red-600 border-red-500 text-white'
                : 'bg-zinc-900 border-zinc-800 text-zinc-400'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Lista de registros */}
      <div className="space-y-2">
        {filtered.map((entry) => {
          const actorCfg = ROLE_CONFIGS[entry.actorRole];
          return (
            <article
              key={entry.id}
              className="rounded-2xl bg-[#121216] border border-zinc-800 p-3 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0">
                  <div className="h-7 w-7 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center shrink-0 mt-0.5">
                    {categoryIcon(entry.category)}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[12px] font-bold text-white leading-snug">
                      {entry.action}
                    </div>
                    <div className="text-[10.5px] text-zinc-400 truncate">
                      En: <strong className="text-zinc-200">{entry.target}</strong>
                    </div>
                  </div>
                </div>
                <span className="text-[9.5px] text-zinc-500 shrink-0">
                  {formatWhen(entry.timestamp)}
                </span>
              </div>

              {(entry.oldValue || entry.newValue) && (
                <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] bg-black/45 rounded-xl px-2.5 py-1.5 border border-zinc-800/80">
                  {entry.oldValue && (
                    <span className="text-zinc-400 line-through">{entry.oldValue}</span>
                  )}
                  {entry.oldValue && entry.newValue && (
                    <ArrowRight className="w-3 h-3 text-red-400 shrink-0" />
                  )}
                  {entry.newValue && (
                    <span className="font-semibold text-emerald-300">{entry.newValue}</span>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between pt-0.5">
                <span className="text-[10px] text-zinc-400">
                  Modificado por: <strong className="text-zinc-200">{entry.actorName}</strong>
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[8.5px] font-bold uppercase border ${actorCfg.badgeClass}`}
                >
                  {actorCfg.shortLabel}
                </span>
              </div>
            </article>
          );
        })}

        {filtered.length === 0 && (
          <div className="rounded-2xl bg-[#121216] border border-zinc-800 p-6 text-center text-[12px] text-zinc-400">
            No hay movimientos registrados con ese filtro.
          </div>
        )}
      </div>
    </div>
  );
};
