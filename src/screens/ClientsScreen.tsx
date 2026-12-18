import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Cake,
  CheckCircle2,
  Download,
  FileText,
  Pencil,
  Phone,
  Plus,
  Search,
  Send,
  X,
} from 'lucide-react';
import { isBirthdayToday, useApp } from '../context/AppContext';
import { VEHICLE_TYPES } from '../data/catalog';
import { convertFromBrl, formatBrl, formatUsd, formatVes } from '../services/currencyService';
import type { ClientRecord, VehicleTypeId } from '../types';

export const ClientsScreen: React.FC = () => {
  const {
    clients,
    rates,
    roleConfig,
    markClientPaid,
    addClientDebt,
    sendPaymentReminder,
    updateClientRecord,
    birthdayPromo,
    updateBirthdayPromo,
    sendBirthdayGreeting,
  } = useApp();

  const [filter, setFilter] = useState<'todos' | 'morosos' | 'cumpleanos' | 'vip'>('todos');
  const [query, setQuery] = useState('');
  const [debtTargetId, setDebtTargetId] = useState<string | null>(null);
  const [debtAmount, setDebtAmount] = useState('45');
  const [debtNote, setDebtNote] = useState('');
  const [historyClient, setHistoryClient] = useState<ClientRecord | null>(null);

  // Editor de cliente/vehículo (registra cada campo cambiado en Bitácora)
  const [editingClient, setEditingClient] = useState<ClientRecord | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editPlate, setEditPlate] = useState('');
  const [editVehicleType, setEditVehicleType] = useState<VehicleTypeId>('sedan');
  const [editVehicleModel, setEditVehicleModel] = useState('');
  const [editBirthday, setEditBirthday] = useState('');

  // Editor de promo cumpleaños
  const [discountDraft, setDiscountDraft] = useState(String(birthdayPromo.discountPercent));
  const [templateDraft, setTemplateDraft] = useState(birthdayPromo.messageTemplate);

  const canManageDebts = roleConfig.permissions.canManageDebts;
  const canEditBirthday = roleConfig.permissions.canEditBirthdayPromo;

  const birthdayClients = useMemo(
    () => clients.filter((c) => isBirthdayToday(c.birthday)),
    [clients]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clients.filter((c) => {
      const fOk =
        filter === 'todos' ||
        (filter === 'morosos' && c.balanceOwedBrl > 0) ||
        (filter === 'cumpleanos' && isBirthdayToday(c.birthday)) ||
        (filter === 'vip' && c.tier === 'Campeón Pro');
      const qOk =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.plate.toLowerCase().includes(q) ||
        c.vehicleModel.toLowerCase().includes(q);
      return fOk && qOk;
    });
  }, [clients, filter, query]);

  const delinquent = clients.filter((c) => c.balanceOwedBrl > 0);
  const totalDebtBrl = delinquent.reduce((s, c) => s + c.balanceOwedBrl, 0);
  const thisYear = new Date().getFullYear();

  const openEditModal = (cl: ClientRecord) => {
    setEditingClient(cl);
    setEditName(cl.name);
    setEditPhone(cl.phone);
    setEditPlate(cl.plate);
    setEditVehicleType(cl.vehicleType || 'sedan');
    setEditVehicleModel(cl.vehicleModel);
    setEditBirthday(cl.birthday || '');
  };

  const saveEditClient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClient) return;
    updateClientRecord(editingClient.id, {
      name: editName,
      phone: editPhone,
      plate: editPlate,
      vehicleType: editVehicleType,
      vehicleModel: editVehicleModel,
      birthday: editBirthday || undefined,
    });
    setEditingClient(null);
  };

  const submitDebt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!debtTargetId) return;
    const val = parseFloat(debtAmount.replace(',', '.'));
    if (val > 0) {
      addClientDebt(debtTargetId, val, debtNote.trim() || undefined);
    }
    setDebtTargetId(null);
    setDebtNote('');
    setDebtAmount('45');
  };

  const saveBirthdayConfig = () => {
    const pct = Math.min(100, Math.max(1, parseFloat(discountDraft) || birthdayPromo.discountPercent));
    setDiscountDraft(String(pct));
    updateBirthdayPromo({
      discountPercent: pct,
      messageTemplate: templateDraft.trim() || birthdayPromo.messageTemplate,
    });
  };

  return (
    <div className="px-3.5 py-3.5 space-y-3.5">
      <div>
        <h1 className="font-display font-bold text-[20px] text-white leading-tight">
          Clientes, Morosos & Cumpleaños
        </h1>
        <p className="text-[11px] text-zinc-400 mt-0.5">
          {clients.length} registrados · {delinquent.length} morosos · {birthdayClients.length} cumpleaños hoy
        </p>
      </div>

      {/* Configuración de Feliz Cumpleaños y % descuento (editable por Admin/Gerente/Dev) */}
      {canEditBirthday && (
        <section className="rounded-2xl bg-gradient-to-br from-pink-950/35 to-[#121216] border border-pink-500/35 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-xl bg-pink-500/20 text-pink-300 flex items-center justify-center">
                <Cake className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-[12.5px] font-bold text-white leading-tight">
                  Descuento de Cumpleaños
                </h2>
                <p className="text-[10px] text-pink-200/80">
                  Editable por Admin y Gerente · Hoy: {birthdayClients.length} festejado(s)
                </p>
              </div>
            </div>
            <button
              onClick={() => updateBirthdayPromo({ enabled: !birthdayPromo.enabled })}
              className={`px-2.5 py-1 rounded-full text-[9.5px] font-bold border ${
                birthdayPromo.enabled
                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                  : 'bg-zinc-900 border-zinc-700 text-zinc-400'
              }`}
            >
              {birthdayPromo.enabled ? 'Activa' : 'Pausada'}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-[11px] text-zinc-300 flex-1">Porcentaje de descuento (%)</label>
            <input
              type="number"
              min={1}
              max={100}
              value={discountDraft}
              onChange={(e) => setDiscountDraft(e.target.value)}
              className="w-16 rounded-lg bg-black/60 border border-pink-500/40 px-2 py-1 text-[13px] font-bold text-white text-center"
            />
            <button
              onClick={saveBirthdayConfig}
              className="px-3 py-1 rounded-lg bg-pink-600 hover:bg-pink-500 text-white text-[11px] font-bold"
            >
              Guardar
            </button>
          </div>

          <textarea
            rows={2}
            value={templateDraft}
            onChange={(e) => setTemplateDraft(e.target.value)}
            className="w-full rounded-xl bg-black/50 border border-zinc-800 px-2.5 py-1.5 text-[10.5px] text-zinc-200 resize-none focus:outline-none focus:border-pink-500/60"
            placeholder="Usa {nombre} y {descuento}"
          />
          <div className="text-[9.5px] text-zinc-500">
            Variables disponibles: <code className="text-pink-300">{'{nombre}'}</code> y{' '}
            <code className="text-pink-300">{'{descuento}'}</code>
          </div>
        </section>
      )}

      {/* Alerta resumen morosos */}
      {delinquent.length > 0 && (
        <div className="rounded-2xl bg-red-950/30 border border-red-500/40 p-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
            <div>
              <div className="text-[11.5px] font-bold text-white">
                {delinquent.length} cliente(s) moroso(s)
              </div>
              <div className="text-[10px] text-red-200/80">
                Total por cobrar: <strong>{formatBrl(totalDebtBrl)}</strong>
              </div>
            </div>
          </div>
          <button
            onClick={() => setFilter('morosos')}
            className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-[10.5px] font-bold shrink-0"
          >
            Ver
          </button>
        </div>
      )}

      {/* Buscador */}
      <div className="relative">
        <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar nombre, placa o vehículo..."
          className="w-full rounded-xl bg-zinc-900/90 border border-zinc-800 pl-9 pr-3 py-2 text-[12.5px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500"
        />
      </div>

      {/* Filtros */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {[
          { id: 'todos' as const, label: `Todos (${clients.length})` },
          { id: 'cumpleanos' as const, label: `🎂 Hoy (${birthdayClients.length})` },
          { id: 'morosos' as const, label: `Morosos (${delinquent.length})` },
          { id: 'vip' as const, label: 'VIP' },
        ].map((f) => (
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

      {/* Lista de clientes */}
      <div className="space-y-2">
        {filtered.map((cl) => {
          const isOwed = cl.balanceOwedBrl > 0;
          const isBday = isBirthdayToday(cl.birthday);
          const greeted = cl.birthdayGreetedYear === thisYear;
          const conv = convertFromBrl(cl.balanceOwedBrl, rates);

          return (
            <article
              key={cl.id}
              className={`rounded-2xl border p-3 space-y-2 ${
                isBday
                  ? 'bg-pink-950/15 border-pink-500/40'
                  : isOwed
                  ? 'bg-red-950/15 border-red-500/35'
                  : 'bg-[#121216] border-zinc-800'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2 className="text-[13px] font-bold text-white truncate">{cl.name}</h2>
                    {isBday && (
                      <span className="px-1.5 py-0.5 rounded bg-pink-500/25 border border-pink-400/40 text-[8.5px] font-bold text-pink-200 uppercase">
                        🎂 Cumple hoy
                      </span>
                    )}
                    <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-[8.5px] font-bold text-zinc-300 uppercase shrink-0">
                      {cl.tier}
                    </span>
                  </div>
                  <div className="text-[10.5px] text-zinc-400 mt-0.5 truncate">
                    {cl.vehicleModel} · <strong className="text-zinc-200">{cl.plate}</strong>
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-zinc-500 mt-0.5">
                    <span className="inline-flex items-center gap-1">
                      <Phone className="w-2.5 h-2.5" />
                      {cl.phone}
                    </span>
                    <span>•</span>
                    <span>{cl.totalWashes} lavados</span>
                  </div>
                </div>

                {isOwed ? (
                  <div className="text-right shrink-0">
                    <div className="text-[13px] font-display font-bold text-red-400">
                      {formatBrl(conv.brl)}
                    </div>
                    <div className="text-[9px] text-zinc-400">{formatUsd(conv.usd)}</div>
                    <div className="text-[9px] text-red-300/80">{formatVes(conv.ves)}</div>
                  </div>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-[9.5px] font-bold text-emerald-300 shrink-0">
                    Al día
                  </span>
                )}
              </div>

              {cl.notes && (
                <p className="text-[10px] text-zinc-400 bg-black/30 rounded-lg px-2.5 py-1.5 border border-zinc-800/80">
                  {cl.notes}
                </p>
              )}

              {/* Acciones */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-zinc-800/80">
                {isBday && canEditBirthday && (
                  <button
                    onClick={() => sendBirthdayGreeting(cl.id)}
                    className={`flex-1 py-1.5 rounded-lg text-[10.5px] font-bold flex items-center justify-center gap-1 ${
                      greeted
                        ? 'bg-pink-950/50 border border-pink-500/30 text-pink-200'
                        : 'bg-pink-600 hover:bg-pink-500 text-white'
                    }`}
                  >
                    <Send className="w-3 h-3" />
                    {greeted ? 'Reenviar felicitación' : `Feliz Cumple (-${birthdayPromo.discountPercent}%)`}
                  </button>
                )}

                {canManageDebts && isOwed && (
                  <>
                    <button
                      onClick={() => sendPaymentReminder(cl.id)}
                      className="flex-1 py-1.5 rounded-lg bg-red-600/20 border border-red-500/40 text-red-300 text-[10.5px] font-bold flex items-center justify-center gap-1"
                    >
                      <Bell className="w-3 h-3" />
                      Cobrar
                    </button>
                    <button
                      onClick={() => markClientPaid(cl.id)}
                      className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10.5px] font-bold flex items-center justify-center gap-1"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      Pagado
                    </button>
                  </>
                )}

                {canManageDebts && !isOwed && (
                  <button
                    onClick={() => setDebtTargetId(cl.id)}
                    className="py-1.5 px-2.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 text-[10px] font-semibold flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    Saldo
                  </button>
                )}

                {canManageDebts && (
                  <button
                    onClick={() => openEditModal(cl)}
                    className="py-1.5 px-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[10px] font-semibold flex items-center gap-1 ml-auto"
                  >
                    <Pencil className="w-3 h-3" />
                    Editar
                  </button>
                )}
                <button
                  onClick={() => setHistoryClient(cl)}
                  className="py-1.5 px-2 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-zinc-300 text-[10px] font-semibold flex items-center gap-1"
                >
                  <FileText className="w-3 h-3 text-sky-400" />
                  Estado
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Modal: editar cliente / tipo de vehículo / placa (queda en Bitácora) */}
      {editingClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <form
            onSubmit={saveEditClient}
            className="w-full max-w-[380px] rounded-2xl bg-[#131318] border border-zinc-800 p-4 space-y-2.5"
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
              <h3 className="font-display font-bold text-[15px] text-white">
                Editar Cliente / Vehículo
              </h3>
              <button type="button" onClick={() => setEditingClient(null)} className="text-zinc-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="block text-[10px] text-zinc-400">
                Nombre completo
                <input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="mt-1 w-full rounded-xl bg-black/60 border border-zinc-700 px-3 py-2 text-[12.5px] text-white"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block text-[10px] text-zinc-400">
                  Placa
                  <input
                    value={editPlate}
                    onChange={(e) => setEditPlate(e.target.value.toUpperCase())}
                    className="mt-1 w-full rounded-xl bg-black/60 border border-zinc-700 px-3 py-2 text-[12.5px] uppercase text-white"
                  />
                </label>
                <label className="block text-[10px] text-zinc-400">
                  Tipo de vehículo
                  <select
                    value={editVehicleType}
                    onChange={(e) => setEditVehicleType(e.target.value as VehicleTypeId)}
                    className="mt-1 w-full rounded-xl bg-black/60 border border-zinc-700 px-2.5 py-2 text-[12px] text-white"
                  >
                    {VEHICLE_TYPES.map((vt) => (
                      <option key={vt.id} value={vt.id}>
                        {vt.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="block text-[10px] text-zinc-400">
                Modelo del vehículo
                <input
                  value={editVehicleModel}
                  onChange={(e) => setEditVehicleModel(e.target.value)}
                  className="mt-1 w-full rounded-xl bg-black/60 border border-zinc-700 px-3 py-2 text-[12.5px] text-white"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block text-[10px] text-zinc-400">
                  Teléfono
                  <input
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="mt-1 w-full rounded-xl bg-black/60 border border-zinc-700 px-3 py-2 text-[12px] text-white"
                  />
                </label>
                <label className="block text-[10px] text-zinc-400">
                  Cumpleaños
                  <input
                    type="date"
                    value={editBirthday}
                    onChange={(e) => setEditBirthday(e.target.value)}
                    className="mt-1 w-full rounded-xl bg-black/60 border border-zinc-700 px-2.5 py-2 text-[11.5px] text-white"
                  />
                </label>
              </div>
            </div>

            <p className="text-[9.5px] text-zinc-500">
              Todos los cambios quedan registrados automáticamente en la Bitácora.
            </p>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-[12px] font-bold"
            >
              Guardar cambios
            </button>
          </form>
        </div>
      )}

      {/* Modal estado de cuenta / historial exportable CSV */}
      {historyClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-[370px] rounded-2xl bg-[#131318] border border-zinc-800 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
              <div>
                <h3 className="font-display font-bold text-[15px] text-white">Estado de Cuenta</h3>
                <p className="text-[10.5px] text-zinc-400">{historyClient.name} · {historyClient.plate}</p>
              </div>
              <button onClick={() => setHistoryClient(null)} className="text-zinc-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="rounded-xl bg-black/45 border border-zinc-800 p-2.5">
                <div className="text-[9.5px] text-zinc-500">Lavados totales</div>
                <div className="font-display font-bold text-[18px] text-white">{historyClient.totalWashes}</div>
              </div>
              <div className="rounded-xl bg-black/45 border border-zinc-800 p-2.5">
                <div className="text-[9.5px] text-zinc-500">Saldo pendiente</div>
                <div className={`font-display font-bold text-[16px] ${historyClient.balanceOwedBrl > 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                  {formatBrl(historyClient.balanceOwedBrl)}
                </div>
              </div>
            </div>
            <div className="text-[11px] text-zinc-400 space-y-1 bg-black/30 rounded-xl p-2.5 border border-zinc-800/80">
              <div><strong className="text-zinc-200">Vehículo:</strong> {historyClient.vehicleModel}</div>
              <div><strong className="text-zinc-200">Nivel / Puntos:</strong> {historyClient.tier} ({historyClient.points} pts)</div>
              <div><strong className="text-zinc-200">Última visita:</strong> {historyClient.lastVisit}</div>
            </div>
            <button
              onClick={() => {
                const csv = `Cliente,Placa,Vehiculo,Nivel,Lavados,Puntos,Saldo_BRL\n"${historyClient.name}",${historyClient.plate},"${historyClient.vehicleModel}",${historyClient.tier},${historyClient.totalWashes},${historyClient.points},${historyClient.balanceOwedBrl.toFixed(2)}\n`;
                const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `Estado-${historyClient.plate}.csv`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-[12px] font-bold flex items-center justify-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              Exportar estado de cuenta (CSV)
            </button>
          </div>
        </div>
      )}

      {/* Modal simple para agregar deuda */}
      {debtTargetId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <form
            onSubmit={submitDebt}
            className="w-full max-w-[360px] rounded-2xl bg-[#131318] border border-zinc-800 p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-[15px] text-white">Registrar saldo (R$)</h3>
              <button type="button" onClick={() => setDebtTargetId(null)} className="text-zinc-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="number"
              step="0.01"
              value={debtAmount}
              onChange={(e) => setDebtAmount(e.target.value)}
              className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3 py-2 text-[14px] font-bold text-white"
              placeholder="Monto en R$"
            />
            <input
              type="text"
              value={debtNote}
              onChange={(e) => setDebtNote(e.target.value)}
              className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3 py-2 text-[12px] text-white"
              placeholder="Concepto (ej. Lavado corporativo)"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-red-600 text-white text-[12px] font-bold"
            >
              Guardar saldo pendiente
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
