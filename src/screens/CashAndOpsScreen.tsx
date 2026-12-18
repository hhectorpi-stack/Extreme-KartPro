import React, { useMemo, useState } from 'react';
import {
  Archive,
  BellRing,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  Lock,
  Play,
  Plus,
  Printer,
  Tag,
  Trash2,
  UserCheck,
  UserPlus,
  Wallet,
} from 'lucide-react';
import { BTN_PRIMARY, CARD, INPUT, LABEL, SECTION_TITLE, SELECT } from '../components/styles';
import { EmptyState, FlashMessage } from '../components/ui';
import { useApp } from '../context/app-context';
import { paymentLabel } from '../data/catalog';
import { ROLE_CONFIGS } from '../data/roles';
import { useFlash } from '../hooks/useFlash';
import { couponValueLabel, isCouponExhausted, isCouponExpired } from '../lib/coupons';
import { downloadFile, toCsv } from '../lib/csv';
import { addDaysLocal, formatDateTime } from '../lib/dates';
import { STAFF_ROLES } from '../lib/pins';
import { BAYS } from '../lib/queue';
import { convertFromBrl, formatBrl, formatUsd, formatVes } from '../services/currencyService';
import { summarizeCash } from '../state/selectors';
import type { CashTransaction, DynamicCoupon, PaymentMethod, StaffRole } from '../types';

type OpsTab = 'caja' | 'cupones' | 'turnos' | 'alertas';

const TX_TYPE_LABEL: Record<CashTransaction['type'], string> = {
  servicio: 'Servicios',
  tienda: 'Tienda',
  abono: 'Abonos de deuda',
};

function exportTransactions(txs: CashTransaction[], filename: string) {
  const csv = toCsv(
    ['ID', 'Fecha y hora', 'Tipo', 'Concepto', 'Cliente', 'Método', 'Cobró', 'Monto BRL', 'Referencia'],
    txs.map((t) => [
      t.id,
      formatDateTime(t.timestamp),
      TX_TYPE_LABEL[t.type],
      t.concept,
      t.clientName,
      paymentLabel(t.paymentMethod),
      t.operatorName,
      t.amountBrl.toFixed(2),
      t.refId ?? '',
    ])
  );
  downloadFile(filename, csv, 'text/csv;charset=utf-8');
}

// ───────────── Caja ─────────────

const CashTab: React.FC = () => {
  const { data, rates, today, closeCash } = useApp();
  const { flash, report } = useFlash();
  const [confirmClose, setConfirmClose] = useState(false);
  const [openClosure, setOpenClosure] = useState<string | null>(null);
  const txs = data.cashTransactions;
  const summary = useMemo(() => summarizeCash(txs), [txs]);
  const conv = convertFromBrl(summary.totalBrl, rates);

  const byOperator = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of txs) map.set(t.operatorName, (map.get(t.operatorName) ?? 0) + t.amountBrl);
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [txs]);

  return (
    <div className="space-y-3 print-area">
      <div className="carbon-surface rounded-2xl border border-red-500/35 p-4 space-y-2.5">
        <div className="text-[11px] font-bold uppercase tracking-widest text-red-400">Caja abierta</div>
        <div className="font-display font-bold text-[26px] text-white leading-none">{formatBrl(summary.totalBrl)}</div>
        <div className="flex flex-wrap gap-2 text-[12px] text-zinc-300">
          <span className="text-emerald-400 font-semibold">{formatUsd(conv.usd)}</span>
          <span aria-hidden>•</span>
          <span className="text-red-300 font-semibold">{formatVes(conv.ves)}</span>
          <span aria-hidden>•</span>
          <span className="text-zinc-400">{summary.count} movimientos</span>
        </div>
        <p className="text-[11.5px] text-zinc-400">Solo suma dinero realmente cobrado: pagos confirmados, ventas de tienda y abonos.</p>

        {confirmClose ? (
          <div className="rounded-xl bg-black/40 border border-red-500/40 p-2.5 space-y-2 no-print">
            <p className="text-[12px] text-zinc-200">
              ¿Cerrar la caja con {formatBrl(summary.totalBrl)}? Los movimientos pasan al historial y la caja queda en cero.
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => {
                  if (report(closeCash(), 'Caja cerrada y archivada.')) setConfirmClose(false);
                }}
                className="py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[12px] font-bold"
              >
                Sí, cerrar caja
              </button>
              <button onClick={() => setConfirmClose(false)} className="py-2 rounded-lg bg-zinc-800 text-zinc-200 text-[12px] font-bold">
                Volver
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-1.5 pt-1 no-print">
            <button
              onClick={() => setConfirmClose(true)}
              disabled={txs.length === 0}
              className="py-2 rounded-xl bg-red-600 hover:bg-red-500 disabled:bg-zinc-800 disabled:text-zinc-500 text-white text-[12px] font-bold flex items-center justify-center gap-1"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Cerrar
            </button>
            <button
              onClick={() => exportTransactions(txs, `caja-abierta-${today}.csv`)}
              disabled={txs.length === 0}
              className="py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 text-zinc-200 text-[12px] font-bold flex items-center justify-center gap-1"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>
            <button
              onClick={() => window.print()}
              className="py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[12px] font-bold flex items-center justify-center gap-1"
            >
              <Printer className="w-3.5 h-3.5" />
              Imprimir
            </button>
          </div>
        )}
        <FlashMessage flash={flash} />
      </div>

      {summary.count > 0 && (
        <div className="grid grid-cols-2 gap-2">
          <section className={`${CARD} p-3 space-y-1.5`}>
            <h2 className={SECTION_TITLE}>Por método</h2>
            {(Object.entries(summary.byMethod) as Array<[PaymentMethod, number]>).map(([m, sum]) => (
              <div key={m} className="flex justify-between gap-2 text-[12px]">
                <span className="text-zinc-300 truncate">{paymentLabel(m)}</span>
                <span className="font-display font-bold text-white">{formatBrl(sum)}</span>
              </div>
            ))}
          </section>
          <section className={`${CARD} p-3 space-y-1.5`}>
            <h2 className={SECTION_TITLE}>Por tipo</h2>
            {(Object.keys(TX_TYPE_LABEL) as Array<CashTransaction['type']>).map((t) => (
              <div key={t} className="flex justify-between gap-2 text-[12px]">
                <span className="text-zinc-300">{TX_TYPE_LABEL[t]}</span>
                <span className="font-display font-bold text-white">{formatBrl(summary.byType[t])}</span>
              </div>
            ))}
            <h2 className={`${SECTION_TITLE} pt-1`}>Por persona</h2>
            {byOperator.map(([name, sum]) => (
              <div key={name} className="flex justify-between gap-2 text-[12px]">
                <span className="text-zinc-300 truncate">{name}</span>
                <span className="font-display font-bold text-emerald-400">{formatBrl(sum)}</span>
              </div>
            ))}
          </section>
        </div>
      )}

      <section className="space-y-1.5">
        <h2 className={SECTION_TITLE}>Movimientos</h2>
        {txs.length === 0 ? (
          <EmptyState icon={<Wallet className="w-8 h-8" />} title="Sin movimientos en la caja abierta" />
        ) : (
          txs.slice(0, 40).map((t) => (
            <div key={t.id} className="rounded-xl bg-[#121216] border border-zinc-800 px-3 py-2 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[12.5px] font-bold text-white truncate">{t.concept}</div>
                <div className="text-[11px] text-zinc-400 truncate">
                  {t.clientName} · {paymentLabel(t.paymentMethod)} · {formatDateTime(t.timestamp)}
                </div>
              </div>
              <span className="text-[12.5px] font-display font-bold text-emerald-400 shrink-0">{formatBrl(t.amountBrl)}</span>
            </div>
          ))
        )}
      </section>

      {data.cashClosures.length > 0 && (
        <section className="space-y-1.5 no-print">
          <h2 className={SECTION_TITLE}>Cierres anteriores</h2>
          {data.cashClosures.map((c) => {
            const open = openClosure === c.id;
            return (
              <div key={c.id} className="rounded-xl bg-[#121216] border border-zinc-800">
                <button
                  onClick={() => setOpenClosure(open ? null : c.id)}
                  aria-expanded={open}
                  className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Archive className="w-4 h-4 text-zinc-500 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-bold text-white">{formatDateTime(c.closedAt)}</div>
                      <div className="text-[11px] text-zinc-400 truncate">
                        {c.count} mov. · cerró {c.closedBy}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[12.5px] font-display font-bold text-white">{formatBrl(c.totalBrl)}</span>
                    <ChevronDown className={`w-4 h-4 text-zinc-500 transition-transform ${open ? 'rotate-180' : ''}`} />
                  </div>
                </button>
                {open && (
                  <div className="px-3 pb-3 space-y-1.5 border-t border-zinc-800/80 pt-2">
                    {(Object.entries(c.byMethod) as Array<[PaymentMethod, number]>).map(([m, sum]) => (
                      <div key={m} className="flex justify-between text-[12px]">
                        <span className="text-zinc-400">{paymentLabel(m)}</span>
                        <span className="text-white font-semibold">{formatBrl(sum)}</span>
                      </div>
                    ))}
                    <button
                      onClick={() => exportTransactions(c.transactions, `cierre-${c.closedAt.slice(0, 10)}-${c.id.slice(-4)}.csv`)}
                      className="w-full mt-1 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-200 text-[12px] font-bold flex items-center justify-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" /> Exportar CSV
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
};

// ───────────── Cupones ─────────────

const CouponForm: React.FC = () => {
  const { data, today, addCoupon } = useApp();
  const { flash, report } = useFlash();
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<DynamicCoupon['discountType']>('percent');
  const [value, setValue] = useState('10');
  const [scope, setScope] = useState<DynamicCoupon['serviceScope']>('all');
  const [serviceId, setServiceId] = useState(data.services[0]?.id ?? '');
  const [limitMode, setLimitMode] = useState<'once' | 'multi' | 'unlimited'>('once');
  const [maxUses, setMaxUses] = useState('5');
  const [expiresAt, setExpiresAt] = useState(addDaysLocal(today, 30));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addCoupon({
      code,
      description,
      discountType,
      value: Number(value.replace(',', '.')),
      serviceScope: scope,
      serviceId: scope === 'single' ? serviceId : undefined,
      maxUses: limitMode === 'once' ? 1 : limitMode === 'unlimited' ? null : Number(maxUses),
      expiresAt,
    });
    if (report(res, res.ok ? `Cupón ${res.code} creado.` : undefined)) {
      setCode('');
      setDescription('');
    }
  };

  const chip = (active: boolean) =>
    `py-1.5 rounded-lg text-[12px] font-bold border ${active ? 'bg-red-600/25 border-red-500 text-white' : 'bg-zinc-900 border-zinc-800 text-zinc-400'}`;

  return (
    <form onSubmit={submit} className="rounded-2xl bg-[#121216] border border-red-500/35 p-3.5 space-y-2.5">
      <h2 className="text-[13px] font-bold text-white flex items-center gap-1.5">
        <Plus className="w-3.5 h-3.5 text-red-400" /> Nuevo cupón
      </h2>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor="cp-code" className={LABEL}>Código</label>
          <input
            id="cp-code"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/\s+/g, ''))}
            placeholder="PROMO15"
            maxLength={20}
            className={`${INPUT} uppercase font-mono`}
          />
        </div>
        <div>
          <label htmlFor="cp-exp" className={LABEL}>Vence</label>
          <input id="cp-exp" type="date" min={today} value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} className={INPUT} />
        </div>
      </div>
      <div>
        <label htmlFor="cp-desc" className={LABEL}>Descripción (opcional)</label>
        <input id="cp-desc" value={description} onChange={(e) => setDescription(e.target.value)} className={INPUT} />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div className="col-span-2">
          <label htmlFor="cp-type" className={LABEL}>Tipo de descuento</label>
          <select id="cp-type" value={discountType} onChange={(e) => setDiscountType(e.target.value as DynamicCoupon['discountType'])} className={SELECT}>
            <option value="percent">Porcentaje (%)</option>
            <option value="fixed_brl">Monto fijo (R$)</option>
          </select>
        </div>
        <div>
          <label htmlFor="cp-value" className={LABEL}>Valor</label>
          <input
            id="cp-value"
            type="number"
            step="0.5"
            min={1}
            max={discountType === 'percent' ? 100 : undefined}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className={`${INPUT} text-center font-bold`}
          />
        </div>
      </div>
      <fieldset className="space-y-1.5">
        <legend className={LABEL}>Aplica a</legend>
        <div className="grid grid-cols-2 gap-1.5">
          <button type="button" aria-pressed={scope === 'all'} onClick={() => setScope('all')} className={chip(scope === 'all')}>
            Todos los servicios
          </button>
          <button type="button" aria-pressed={scope === 'single'} onClick={() => setScope('single')} className={chip(scope === 'single')}>
            Un servicio
          </button>
        </div>
        {scope === 'single' && (
          <select aria-label="Servicio del cupón" value={serviceId} onChange={(e) => setServiceId(e.target.value)} className={SELECT}>
            {data.services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({formatBrl(s.priceBrl)})
              </option>
            ))}
          </select>
        )}
      </fieldset>
      <fieldset className="space-y-1.5">
        <legend className={LABEL}>Límite de usos</legend>
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { id: 'once', label: '1 vez' },
              { id: 'multi', label: 'N veces' },
              { id: 'unlimited', label: 'Ilimitado' },
            ] as const
          ).map((opt) => (
            <button type="button" key={opt.id} aria-pressed={limitMode === opt.id} onClick={() => setLimitMode(opt.id)} className={chip(limitMode === opt.id)}>
              {opt.label}
            </button>
          ))}
        </div>
        {limitMode === 'multi' && (
          <input
            aria-label="Máximo de usos"
            type="number"
            min={2}
            step={1}
            value={maxUses}
            onChange={(e) => setMaxUses(e.target.value)}
            className={`${INPUT} w-28 text-center font-bold`}
          />
        )}
      </fieldset>
      <FlashMessage flash={flash} />
      <button type="submit" className={`${BTN_PRIMARY} w-full py-2.5 text-[13px]`}>
        Crear cupón
      </button>
    </form>
  );
};

const CouponsTab: React.FC = () => {
  const { data, today, can, toggleCoupon, deleteCoupon } = useApp();
  const canManage = can('canManageCoupons');
  const { flash, report } = useFlash();
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const clientName = (id?: string) => (id ? data.clients.find((c) => c.id === id)?.name ?? id : '');

  return (
    <div className="space-y-3">
      {canManage ? (
        <CouponForm />
      ) : (
        <div className="rounded-2xl bg-zinc-900/70 border border-zinc-800 p-3.5 flex items-center gap-2.5 text-[12px] text-zinc-400">
          <Lock className="w-4 h-4 text-red-400 shrink-0" />
          <span>Crear y editar cupones es exclusivo del administrador.</span>
        </div>
      )}
      <FlashMessage flash={flash} />
      <div className="space-y-2">
        {data.dynamicCoupons.length === 0 && <EmptyState icon={<Tag className="w-8 h-8" />} title="No hay cupones" />}
        {data.dynamicCoupons.map((cp) => {
          const exhausted = isCouponExhausted(cp);
          const expired = isCouponExpired(cp, today);
          const usable = cp.active && !exhausted && !expired;
          return (
            <div
              key={cp.id}
              className={`rounded-2xl border p-3 flex items-start justify-between gap-2 bg-[#121216] ${usable ? 'border-emerald-500/35' : 'border-zinc-800 opacity-75'}`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono font-bold text-[13px] text-white">{cp.code}</span>
                  <span className="px-1.5 py-0.5 rounded bg-red-600/20 text-red-300 text-[10.5px] font-bold">{couponValueLabel(cp)}</span>
                  <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 text-[10.5px] font-bold">
                    {cp.serviceScope === 'all' ? 'Todos' : cp.serviceName || '1 servicio'}
                  </span>
                  {cp.ownerClientId && (
                    <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 text-[10.5px] font-bold">Personal</span>
                  )}
                  {!cp.active && <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 text-[10.5px] font-bold">Pausado</span>}
                  {exhausted && <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10.5px] font-bold">Agotado</span>}
                  {expired && <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 text-[10.5px] font-bold">Vencido</span>}
                </div>
                <div className="text-[11.5px] text-zinc-400 truncate mt-0.5">
                  {cp.ownerClientId ? `De ${clientName(cp.ownerClientId)} · ` : ''}
                  {cp.description}
                </div>
                <div className="text-[11px] text-zinc-500 mt-1">
                  {cp.maxUses === null ? `Usado ${cp.usedCount} veces · sin límite` : `Usado ${cp.usedCount}/${cp.maxUses}`} · vence {cp.expiresAt}
                </div>
              </div>
              {canManage && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    role="switch"
                    aria-checked={cp.active}
                    aria-label={`Cupón ${cp.code} ${cp.active ? 'activo' : 'pausado'}`}
                    onClick={() => report(toggleCoupon(cp.id))}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold border ${
                      cp.active ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300' : 'bg-zinc-900 border-zinc-700 text-zinc-400'
                    }`}
                  >
                    {cp.active ? 'Activo' : 'Pausado'}
                  </button>
                  {confirmDelete === cp.id ? (
                    <button
                      onClick={() => {
                        report(deleteCoupon(cp.id), `Cupón ${cp.code} eliminado.`);
                        setConfirmDelete(null);
                      }}
                      className="px-2 py-1 rounded-lg bg-red-600 text-white text-[11px] font-bold"
                    >
                      Borrar
                    </button>
                  ) : (
                    <button
                      onClick={() => setConfirmDelete(cp.id)}
                      aria-label={`Eliminar cupón ${cp.code}`}
                      className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-500 hover:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ───────────── Turnos ─────────────

const ShiftsTab: React.FC = () => {
  const { data, can, addStaff, removeStaff, toggleCheckIn, assignStaffBay } = useApp();
  const canManage = can('canManageCash');
  const { flash, report } = useFlash();
  const [name, setName] = useState('');
  const [role, setRole] = useState<StaffRole>('operador');
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);

  return (
    <div className="space-y-2.5">
      {canManage && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (report(addStaff(name, role), `${name.trim()} agregado al personal.`)) setName('');
          }}
          className="rounded-2xl bg-[#121216] border border-zinc-800 p-3 flex items-end gap-2"
        >
          <div className="flex-1 min-w-0">
            <label htmlFor="st-name" className={LABEL}>Nombre</label>
            <input id="st-name" value={name} onChange={(e) => setName(e.target.value)} className={INPUT} />
          </div>
          <div>
            <label htmlFor="st-role" className={LABEL}>Rol</label>
            <select id="st-role" value={role} onChange={(e) => setRole(e.target.value as StaffRole)} className={SELECT}>
              {STAFF_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_CONFIGS[r].shortLabel}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" aria-label="Agregar personal" className={`${BTN_PRIMARY} h-[38px] px-3`}>
            <UserPlus className="w-4 h-4" />
          </button>
        </form>
      )}
      <FlashMessage flash={flash} />
      {data.staffShifts.length === 0 && <EmptyState icon={<UserCheck className="w-8 h-8" />} title="No hay personal registrado" />}
      {data.staffShifts.map((sh) => (
        <div
          key={sh.id}
          className={`rounded-2xl border p-3 flex items-center justify-between gap-2 bg-[#121216] ${sh.active ? 'border-emerald-500/35' : 'border-zinc-800'}`}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-bold text-white truncate">{sh.staffName}</span>
              <span className="text-[10.5px] uppercase font-bold px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300">{ROLE_CONFIGS[sh.role].shortLabel}</span>
            </div>
            <div className="text-[11px] text-zinc-400 mt-0.5 flex items-center gap-2">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3 text-red-400" />
                {sh.active ? `Entró ${sh.checkIn}` : sh.checkOut ? `Salió ${sh.checkOut}` : 'Sin registro hoy'}
              </span>
              <span aria-hidden>•</span>
              <span>{sh.washesCompleted} entregados</span>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {sh.role === 'operador' && canManage && (
              <select
                aria-label={`Bahía de ${sh.staffName}`}
                value={sh.bay ?? ''}
                onChange={(e) => report(assignStaffBay(sh.id, e.target.value ? Number(e.target.value) : undefined))}
                className="rounded-lg bg-zinc-900 border border-zinc-700 px-1.5 py-1 text-[12px] text-zinc-200"
              >
                <option value="">Sin bahía</option>
                {BAYS.map((b) => (
                  <option key={b} value={b}>
                    Bahía {b}
                  </option>
                ))}
              </select>
            )}
            {sh.role === 'operador' && !canManage && sh.bay && <span className="text-[11px] text-zinc-400">Bahía {sh.bay}</span>}
            <button
              onClick={() => report(toggleCheckIn(sh.id))}
              className={`px-2.5 py-1.5 rounded-lg text-[12px] font-bold ${sh.active ? 'bg-zinc-800 text-zinc-200' : 'bg-emerald-600 text-white'}`}
            >
              {sh.active ? 'Salida' : 'Entrada'}
            </button>
            {canManage &&
              (confirmRemove === sh.id ? (
                <button
                  onClick={() => {
                    report(removeStaff(sh.id));
                    setConfirmRemove(null);
                  }}
                  className="px-2 py-1.5 rounded-lg bg-red-600 text-white text-[11px] font-bold"
                >
                  Quitar
                </button>
              ) : (
                <button
                  onClick={() => setConfirmRemove(sh.id)}
                  aria-label={`Quitar a ${sh.staffName}`}
                  className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-500 hover:text-red-400"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              ))}
          </div>
        </div>
      ))}
    </div>
  );
};

// ───────────── Alertas ─────────────

const AlertsTab: React.FC = () => {
  const { data, toggleAlert, runAlert } = useApp();
  const { flash, report } = useFlash();
  return (
    <div className="space-y-2">
      <p className="text-[12px] text-zinc-400">
        Las alertas activas se revisan solas cada minuto mientras alguien del equipo tiene la app abierta. Morosos e inactivos se envían una vez al día.
      </p>
      <FlashMessage flash={flash} />
      {data.alertRules.map((rule) => (
        <div key={rule.id} className="rounded-2xl bg-[#121216] border border-zinc-800 p-3.5 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-[13px] font-bold text-white leading-tight">{rule.title}</h3>
              <p className="text-[11.5px] text-zinc-400 mt-0.5">{rule.description}</p>
              <div className="text-[11px] text-zinc-500 mt-1">{rule.lastRun ? `Último envío: ${formatDateTime(rule.lastRun)}` : 'Sin envíos todavía'}</div>
            </div>
            <button
              role="switch"
              aria-checked={rule.enabled}
              aria-label={`${rule.title}: ${rule.enabled ? 'activa' : 'apagada'}`}
              onClick={() => report(toggleAlert(rule.id))}
              className={`px-2 py-0.5 rounded-full text-[11px] font-bold border shrink-0 ${
                rule.enabled ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300' : 'bg-zinc-900 border-zinc-700 text-zinc-400'
              }`}
            >
              {rule.enabled ? 'Activa' : 'Apagada'}
            </button>
          </div>
          <button
            onClick={() => report(runAlert(rule.id), 'Alerta ejecutada. El resumen quedó en Mensajes.')}
            className="w-full py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 hover:border-red-500/40 text-[12px] font-bold text-zinc-200 flex items-center justify-center gap-1"
          >
            <Play className="w-3 h-3 text-red-400" />
            Ejecutar ahora
          </button>
        </div>
      ))}
    </div>
  );
};

// ───────────── Pantalla ─────────────

export const CashAndOpsScreen: React.FC = () => {
  const { can } = useApp();
  const tabs = useMemo(
    () =>
      (
        [
          { id: 'caja', label: 'Caja', icon: Wallet, show: can('canManageCash') },
          { id: 'cupones', label: 'Cupones', icon: Tag, show: can('canManageCash') || can('canManageCoupons') },
          { id: 'turnos', label: 'Turnos', icon: UserCheck, show: true },
          { id: 'alertas', label: 'Alertas', icon: BellRing, show: can('canRunAlerts') },
        ] as const
      ).filter((t) => t.show),
    [can]
  );
  const [tab, setTab] = useState<OpsTab>(tabs[0].id);

  return (
    <div className="px-3.5 py-3.5 space-y-3.5">
      <div className="no-print">
        <h1 className="font-display font-bold text-[20px] text-white leading-tight">Operaciones</h1>
        <p className="text-[12px] text-zinc-400 mt-0.5">
          {tabs.length > 1 ? 'Caja, cupones, turnos del personal y alertas automáticas' : 'Entrada y salida del personal'}
        </p>
      </div>

      {tabs.length > 1 && (
        <div
          className="grid gap-1 bg-zinc-900 border border-zinc-800 rounded-xl p-1 no-print"
          style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
          role="tablist"
        >
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`py-2 rounded-lg text-[12px] font-bold flex items-center justify-center gap-1 transition-all ${
                tab === id ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
      )}

      {tab === 'caja' && <CashTab />}
      {tab === 'cupones' && <CouponsTab />}
      {tab === 'turnos' && <ShiftsTab />}
      {tab === 'alertas' && <AlertsTab />}
    </div>
  );
};
