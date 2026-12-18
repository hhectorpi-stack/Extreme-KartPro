import React, { useMemo, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Clock,
  Download,
  Lock,
  Play,
  Plus,
  Printer,
  Tag,
  Trash2,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PAYMENT_METHODS } from '../data/catalog';
import { convertFromBrl, formatBrl, formatUsd, formatVes } from '../services/currencyService';

type OpsTab = 'caja' | 'cupones' | 'turnos' | 'alertas';

export const CashAndOpsScreen: React.FC = () => {
  const {
    roleConfig,
    rates,
    services,
    cashTransactions,
    closeCashRegister,
    dynamicCoupons,
    addDynamicCoupon,
    toggleDynamicCoupon,
    deleteDynamicCoupon,
    staffShifts,
    toggleStaffCheckIn,
    assignShiftBay,
    alertRules,
    toggleAlertRule,
    runAlertRule,
  } = useApp();

  const isOperador = roleConfig.id === 'operador';
  const canManageCoupons = roleConfig.permissions.canManageCoupons;
  const [tab, setTab] = useState<OpsTab>(isOperador ? 'turnos' : 'caja');

  // Formulario nuevo cupón (solo Admin y Developer)
  const [newCode, setNewCode] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newType, setNewType] = useState<'percent' | 'fixed_brl'>('percent');
  const [newValue, setNewValue] = useState('10');
  const [newScope, setNewScope] = useState<'all' | 'single'>('all');
  const [newServiceId, setNewServiceId] = useState<string>('');
  const [useLimitMode, setUseLimitMode] = useState<'once' | 'multi' | 'unlimited'>('once');
  const [maxUsesInput, setMaxUsesInput] = useState('5');
  const [newExpiry, setNewExpiry] = useState('2026-12-31');

  const cashSummary = useMemo(() => {
    const totalBrl = cashTransactions.reduce((s, t) => s + t.amountBrl, 0);
    const byMethod = PAYMENT_METHODS.map((pm) => {
      const sum = cashTransactions
        .filter((t) => t.paymentMethod === pm.id)
        .reduce((s, t) => s + t.amountBrl, 0);
      return { ...pm, sumBrl: sum };
    }).filter((m) => m.sumBrl > 0);

    const byOpMap = new Map<string, number>();
    cashTransactions.forEach((t) => {
      byOpMap.set(t.operatorName, (byOpMap.get(t.operatorName) || 0) + t.amountBrl);
    });
    const byOperator = Array.from(byOpMap.entries()).map(([name, sumBrl]) => ({ name, sumBrl }));

    return { totalBrl, conv: convertFromBrl(totalBrl, rates), byMethod, byOperator };
  }, [cashTransactions, rates]);

  const exportCsv = () => {
    const header = 'ID,Hora,Concepto,Cliente,Metodo,Operador,Monto_BRL\n';
    const rows = cashTransactions
      .map(
        (t) =>
          `${t.id},${t.timestamp},"${t.concept}","${t.clientName}",${t.paymentMethod},"${t.operatorName}",${t.amountBrl.toFixed(2)}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Cierre-Caja-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageCoupons) return;
    const val = parseFloat(newValue.replace(',', '.'));
    if (!newCode.trim() || !(val > 0)) return;
    if (newType === 'percent' && val > 100) return;

    const chosenService =
      newScope === 'single'
        ? services.find((s) => s.id === (newServiceId || services[0]?.id))
        : undefined;

    const maxUses: number | null =
      useLimitMode === 'once'
        ? 1
        : useLimitMode === 'unlimited'
        ? null
        : Math.max(2, parseInt(maxUsesInput, 10) || 2);

    addDynamicCoupon({
      code: newCode.trim().toUpperCase(),
      description:
        newDesc.trim() ||
        (chosenService
          ? `Aplica en ${chosenService.name}`
          : 'Aplica en todos los servicios'),
      discountType: newType,
      value: val,
      serviceScope: chosenService ? 'single' : 'all',
      serviceId: chosenService?.id,
      serviceName: chosenService?.name,
      maxUses,
      expiresAt: newExpiry,
      active: true,
    });
    setNewCode('');
    setNewDesc('');
    setNewValue('10');
    setNewScope('all');
    setUseLimitMode('once');
  };

  return (
    <div className="px-3.5 py-3.5 space-y-3.5">
      <div>
        <h1 className="font-display font-bold text-[20px] text-white leading-tight">
          Operaciones & Gestión
        </h1>
        <p className="text-[11px] text-zinc-400 mt-0.5">
          Cierre de caja, cupones dinámicos, turnos del staff y alertas automáticas
        </p>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-4 gap-1 bg-zinc-900 border border-zinc-800 rounded-xl p-1">
        {(
          [
            { id: 'caja', label: 'Caja', icon: Wallet },
            { id: 'cupones', label: 'Cupones', icon: Tag },
            { id: 'turnos', label: 'Turnos', icon: UserCheck },
            { id: 'alertas', label: 'Alertas', icon: BellRing },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`py-2 rounded-lg text-[10.5px] font-bold flex items-center justify-center gap-1 transition-all ${
              tab === id ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* 1. CIERRE DE CAJA */}
      {tab === 'caja' && (
        <div className="space-y-3">
          <div className="carbon-surface rounded-2xl border border-red-500/35 p-4 space-y-2.5">
            <div className="text-[10px] font-bold uppercase tracking-widest text-red-400">
              Cierre de Caja Diario
            </div>
            <div className="font-display font-bold text-[26px] text-white leading-none">
              {formatBrl(cashSummary.totalBrl)}
            </div>
            <div className="flex flex-wrap gap-2 text-[11px] text-zinc-300">
              <span className="text-emerald-400 font-semibold">{formatUsd(cashSummary.conv.usd)}</span>
              <span>•</span>
              <span className="text-red-300 font-semibold">{formatVes(cashSummary.conv.ves)}</span>
              <span>•</span>
              <span className="text-zinc-400">{cashTransactions.length} mov.</span>
            </div>

            <div className="grid grid-cols-3 gap-1.5 pt-1">
              <button
                onClick={closeCashRegister}
                className="py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-[10.5px] font-bold flex items-center justify-center gap-1"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Cerrar
              </button>
              <button
                onClick={exportCsv}
                className="py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[10.5px] font-bold flex items-center justify-center gap-1"
              >
                <Download className="w-3.5 h-3.5" />
                CSV
              </button>
              <button
                onClick={() => window.print()}
                className="py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[10.5px] font-bold flex items-center justify-center gap-1"
              >
                <Printer className="w-3.5 h-3.5" />
                PDF
              </button>
            </div>
          </div>

          {cashSummary.byMethod.length > 0 && (
            <section className="rounded-2xl bg-[#121216] border border-zinc-800 p-3 space-y-2">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Por método de pago
              </h2>
              {cashSummary.byMethod.map((m) => (
                <div key={m.id} className="flex justify-between text-[12px]">
                  <span className="text-zinc-300">{m.label}</span>
                  <span className="font-display font-bold text-white">{formatBrl(m.sumBrl)}</span>
                </div>
              ))}
            </section>
          )}

          {cashSummary.byOperator.length > 0 && (
            <section className="rounded-2xl bg-[#121216] border border-zinc-800 p-3 space-y-2">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Por operador
              </h2>
              {cashSummary.byOperator.map((op) => (
                <div key={op.name} className="flex justify-between text-[12px]">
                  <span className="text-zinc-300">{op.name}</span>
                  <span className="font-display font-bold text-emerald-400">{formatBrl(op.sumBrl)}</span>
                </div>
              ))}
            </section>
          )}

          {cashTransactions.length === 0 && (
            <div className="rounded-2xl bg-[#121216] border border-zinc-800 p-6 text-center text-[12px] text-zinc-400">
              Sin movimientos de caja hoy.
            </div>
          )}
        </div>
      )}

      {/* 2. CUPONES DINÁMICOS (Generación EXCLUSIVA de Admin y Developer) */}
      {tab === 'cupones' && (
        <div className="space-y-3">
          {canManageCoupons ? (
            <form
              onSubmit={handleAddCoupon}
              className="rounded-2xl bg-[#121216] border border-red-500/35 p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-bold text-white flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5 text-red-400" />
                  Generar Cupón (Admin / Dev)
                </span>
                <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-red-600/20 text-red-300">
                  Exclusivo
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <input
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                  placeholder="Código (ej. PROMO15)"
                  className="rounded-xl bg-black/60 border border-zinc-700 px-3 py-2 text-[12px] uppercase text-white"
                />
                <input
                  type="date"
                  value={newExpiry}
                  onChange={(e) => setNewExpiry(e.target.value)}
                  className="rounded-xl bg-black/60 border border-zinc-700 px-2.5 py-2 text-[11px] text-white"
                />
              </div>

              <input
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Descripción (opcional)"
                className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3 py-2 text-[12px] text-white"
              />

              {/* Tipo de descuento: Porcentaje o Monto */}
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as 'percent' | 'fixed_brl')}
                  className="col-span-2 rounded-xl bg-black/60 border border-zinc-700 px-2.5 py-2 text-[12px] text-white"
                >
                  <option value="percent">Porcentaje (%)</option>
                  <option value="fixed_brl">Monto fijo (R$)</option>
                </select>
                <input
                  type="number"
                  step="0.5"
                  min={1}
                  max={newType === 'percent' ? 100 : undefined}
                  value={newValue}
                  onChange={(e) => setNewValue(e.target.value)}
                  className="rounded-xl bg-black/60 border border-zinc-700 px-2.5 py-2 text-[12px] font-bold text-white text-center"
                />
              </div>

              {/* Alcance: Todos los servicios o un servicio */}
              <div className="space-y-1.5">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setNewScope('all')}
                    className={`py-1.5 rounded-lg text-[10.5px] font-bold border ${
                      newScope === 'all'
                        ? 'bg-red-600/25 border-red-500 text-white'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                    }`}
                  >
                    Todos los servicios
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewScope('single')}
                    className={`py-1.5 rounded-lg text-[10.5px] font-bold border ${
                      newScope === 'single'
                        ? 'bg-red-600/25 border-red-500 text-white'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                    }`}
                  >
                    Un servicio específico
                  </button>
                </div>

                {newScope === 'single' && (
                  <select
                    value={newServiceId || services[0]?.id || ''}
                    onChange={(e) => setNewServiceId(e.target.value)}
                    disabled={services.length === 0}
                    className="w-full rounded-xl bg-black/60 border border-zinc-700 px-2.5 py-2 text-[12px] text-white"
                  >
                    {services.length === 0 ? (
                      <option value="">Activa servicios o Modo Demo</option>
                    ) : (
                      services.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({formatBrl(s.priceBrl)})
                        </option>
                      ))
                    )}
                  </select>
                )}
              </div>

              {/* Límite de uso: Una vez, Varias veces o Ilimitado */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-semibold text-zinc-400">Límite de usos del código</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'once', label: '1 sola vez' },
                      { id: 'multi', label: 'N veces' },
                      { id: 'unlimited', label: 'Ilimitado' },
                    ] as const
                  ).map((opt) => (
                    <button
                      type="button"
                      key={opt.id}
                      onClick={() => setUseLimitMode(opt.id)}
                      className={`py-1.5 rounded-lg text-[10.5px] font-bold border ${
                        useLimitMode === opt.id
                          ? 'bg-emerald-600/25 border-emerald-500 text-emerald-200'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {useLimitMode === 'multi' && (
                  <div className="flex items-center gap-2">
                    <span className="text-[10.5px] text-zinc-400">Máximo de usos permitidos:</span>
                    <input
                      type="number"
                      min={2}
                      value={maxUsesInput}
                      onChange={(e) => setMaxUsesInput(e.target.value)}
                      className="w-20 rounded-lg bg-black/60 border border-zinc-700 px-2 py-1 text-[12px] font-bold text-white text-center"
                    />
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-[12px] font-bold"
              >
                Generar cupón
              </button>
            </form>
          ) : (
            <div className="rounded-2xl bg-zinc-900/70 border border-zinc-800 p-3.5 flex items-center gap-2.5 text-[11px] text-zinc-400">
              <Lock className="w-4 h-4 text-red-400 shrink-0" />
              <span>
                La generación y edición de cupones es exclusiva de <strong>Admin</strong> y{' '}
                <strong>Developer</strong>.
              </span>
            </div>
          )}

          {/* Lista de cupones */}
          <div className="space-y-2">
            {dynamicCoupons.map((cp) => {
              const exhausted = cp.maxUses !== null && cp.usedCount >= cp.maxUses;
              const limitLabel =
                cp.maxUses === null
                  ? `Usado ${cp.usedCount}x · Ilimitado`
                  : `Usado ${cp.usedCount}/${cp.maxUses}${cp.maxUses === 1 ? ' (Uso único)' : ''}`;

              return (
                <div
                  key={cp.id}
                  className={`rounded-2xl border p-3 flex items-start justify-between gap-2 ${
                    cp.active && !exhausted
                      ? 'bg-[#121216] border-emerald-500/35'
                      : 'bg-[#121216] border-zinc-800 opacity-70'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono font-bold text-[13px] text-white">{cp.code}</span>
                      <span className="px-1.5 py-0.5 rounded bg-red-600/20 text-red-300 text-[9px] font-bold">
                        {cp.discountType === 'percent' ? `${cp.value}% OFF` : `-${formatBrl(cp.value)}`}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 text-[8.5px] font-bold uppercase">
                        {cp.serviceScope === 'all' ? 'Todos' : cp.serviceName || '1 servicio'}
                      </span>
                      {exhausted && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[8.5px] font-bold uppercase">
                          Agotado
                        </span>
                      )}
                    </div>
                    <div className="text-[10.5px] text-zinc-400 truncate mt-0.5">{cp.description}</div>
                    <div className="text-[9.5px] text-zinc-500 mt-1">
                      {limitLabel} · Vence: {cp.expiresAt}
                    </div>
                  </div>
                  {canManageCoupons && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => toggleDynamicCoupon(cp.id)}
                        className={`px-2 py-1 rounded-lg text-[9.5px] font-bold border ${
                          cp.active
                            ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                            : 'bg-zinc-900 border-zinc-700 text-zinc-400'
                        }`}
                      >
                        {cp.active ? 'ON' : 'OFF'}
                      </button>
                      <button
                        onClick={() => deleteDynamicCoupon(cp.id)}
                        className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-500 hover:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
            {dynamicCoupons.length === 0 && (
              <div className="rounded-2xl bg-[#121216] border border-zinc-800 p-6 text-center text-[12px] text-zinc-400">
                No hay cupones activos.
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. TURNOS Y ASISTENCIA DEL STAFF */}
      {tab === 'turnos' && (
        <div className="space-y-2">
          {staffShifts.map((sh) => (
            <div
              key={sh.id}
              className={`rounded-2xl border p-3 flex items-center justify-between gap-2 ${
                sh.active ? 'bg-[#121216] border-emerald-500/35' : 'bg-[#121216] border-zinc-800'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[12.5px] font-bold text-white truncate">{sh.staffName}</span>
                  <span className="text-[8.5px] uppercase font-bold px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300">
                    {sh.role}
                  </span>
                </div>
                <div className="text-[10px] text-zinc-400 mt-0.5 flex items-center gap-2">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3 text-red-400" />
                    {sh.active ? `Entrada ${sh.checkIn}` : `Salida ${sh.checkOut || '—'}`}
                  </span>
                  <span>•</span>
                  <span>{sh.washesCompleted} lavados</span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {sh.role === 'operador' && (
                  <select
                    value={sh.bay || ''}
                    onChange={(e) => assignShiftBay(sh.id, Number(e.target.value))}
                    className="rounded-lg bg-zinc-900 border border-zinc-700 px-1.5 py-1 text-[10px] text-zinc-200"
                  >
                    <option value="">B?</option>
                    <option value="1">B1</option>
                    <option value="2">B2</option>
                    <option value="3">B3</option>
                  </select>
                )}
                <button
                  onClick={() => toggleStaffCheckIn(sh.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold ${
                    sh.active ? 'bg-zinc-800 text-zinc-200' : 'bg-emerald-600 text-white'
                  }`}
                >
                  {sh.active ? 'Salir' : 'Entrar'}
                </button>
              </div>
            </div>
          ))}
          {staffShifts.length === 0 && (
            <div className="rounded-2xl bg-[#121216] border border-zinc-800 p-6 text-center text-[12px] text-zinc-400">
              No hay turnos de personal registrados.
            </div>
          )}
        </div>
      )}

      {/* 4. ALERTAS AUTOMATIZADAS */}
      {tab === 'alertas' && (
        <div className="space-y-2">
          {alertRules.map((rule) => (
            <div
              key={rule.id}
              className="rounded-2xl bg-[#121216] border border-zinc-800 p-3.5 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-[12.5px] font-bold text-white leading-tight">{rule.title}</h3>
                  <p className="text-[10.5px] text-zinc-400 mt-0.5">{rule.description}</p>
                  {rule.lastRun && (
                    <div className="text-[9.5px] text-zinc-500 mt-1">Último envío: {rule.lastRun}</div>
                  )}
                </div>
                <button
                  onClick={() => toggleAlertRule(rule.id)}
                  className={`px-2 py-0.5 rounded-full text-[9px] font-bold border shrink-0 ${
                    rule.enabled
                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                      : 'bg-zinc-900 border-zinc-700 text-zinc-400'
                  }`}
                >
                  {rule.enabled ? 'ON' : 'OFF'}
                </button>
              </div>
              <button
                onClick={() => runAlertRule(rule.id)}
                className="w-full py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 hover:border-red-500/40 text-[10.5px] font-bold text-zinc-200 flex items-center justify-center gap-1"
              >
                <Play className="w-3 h-3 text-red-400" />
                Ejecutar ahora
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
