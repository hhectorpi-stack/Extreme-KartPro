import React, { useState } from 'react';
import { Lock, Plus, Tag, Trash2 } from 'lucide-react';
import { BTN_PRIMARY, INPUT, LABEL, SELECT } from '../../components/styles';
import { EmptyState, FlashMessage } from '../../components/ui';
import { useApp } from '../../context/app-context';
import { useFlash } from '../../hooks/useFlash';
import { couponValueLabel, isCouponExhausted, isCouponExpired } from '../../lib/coupons';
import { addDaysLocal } from '../../lib/dates';
import { formatBrl } from '../../services/currencyService';
import type { DynamicCoupon } from '../../types';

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

export const CouponsTab: React.FC = () => {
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
