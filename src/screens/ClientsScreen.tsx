import React, { useMemo, useState } from 'react';
import { AlertTriangle, Bell, Cake, CheckCircle2, Download, FileText, Pencil, Phone, Plus, Search, Send, Users } from 'lucide-react';
import { PaymentMethodPicker } from '../components/PaymentMethodPicker';
import { BTN_PRIMARY, INPUT, LABEL, SELECT } from '../components/styles';
import { EmptyState, FlashMessage, Modal } from '../components/ui';
import { useApp } from '../context/app-context';
import { STAGE_LABELS, VEHICLE_TYPES, paymentLabel } from '../data/catalog';
import { useFlash } from '../hooks/useFlash';
import { downloadFile, toCsv } from '../lib/csv';
import { formatDateShort, formatLastVisit, isBirthdayOn, yearOf } from '../lib/dates';
import { formatBrl } from '../services/currencyService';
import { normalizePhone } from '../state/selectors';
import type { ClientRecord, PaymentMethod, VehicleTypeId } from '../types';

type Filter = 'todos' | 'morosos' | 'aldia' | 'cumpleanos' | 'vip';

const BirthdayPromoEditor: React.FC<{ birthdayCount: number }> = ({ birthdayCount }) => {
  const { data, updateBirthdayPromo } = useApp();
  const promo = data.birthdayPromo;
  const [discount, setDiscount] = useState(String(promo.discountPercent));
  const [template, setTemplate] = useState(promo.messageTemplate);
  const { flash, report } = useFlash();

  return (
    <section className="rounded-2xl bg-gradient-to-br from-pink-950/35 to-[#121216] border border-pink-500/35 p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-xl bg-pink-500/20 text-pink-300 flex items-center justify-center">
            <Cake className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-[13px] font-bold text-white leading-tight">Descuento de cumpleaños</h2>
            <p className="text-[11px] text-pink-200/80">Vale el día del cumpleaños, una vez al año · hoy: {birthdayCount}</p>
          </div>
        </div>
        <button
          role="switch"
          aria-checked={promo.enabled}
          onClick={() => report(updateBirthdayPromo({ enabled: !promo.enabled }))}
          className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
            promo.enabled ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300' : 'bg-zinc-900 border-zinc-700 text-zinc-400'
          }`}
        >
          {promo.enabled ? 'Activa' : 'Pausada'}
        </button>
      </div>
      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          report(updateBirthdayPromo({ discountPercent: Number(discount), messageTemplate: template }), 'Promoción guardada.');
        }}
      >
        <div className="flex items-center gap-2">
          <label htmlFor="bd-pct" className="text-[12px] text-zinc-300 flex-1">
            Descuento (%)
          </label>
          <input
            id="bd-pct"
            type="number"
            min={0}
            max={100}
            step={1}
            value={discount}
            onChange={(e) => setDiscount(e.target.value)}
            className="w-20 rounded-lg bg-black/60 border border-pink-500/40 px-2 py-1 text-[13px] font-bold text-white text-center"
          />
        </div>
        <label htmlFor="bd-tpl" className="sr-only">
          Mensaje de felicitación
        </label>
        <textarea
          id="bd-tpl"
          rows={2}
          value={template}
          onChange={(e) => setTemplate(e.target.value)}
          className="w-full rounded-xl bg-black/50 border border-zinc-800 px-2.5 py-1.5 text-[12px] text-zinc-200 resize-none focus:outline-none focus:border-pink-500/60"
        />
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-zinc-500">
            Variables: <code className="text-pink-300">{'{nombre}'}</code> y <code className="text-pink-300">{'{descuento}'}</code>
          </span>
          <button type="submit" className="px-3 py-1.5 rounded-lg bg-pink-600 hover:bg-pink-500 text-white text-[12px] font-bold">
            Guardar
          </button>
        </div>
        <FlashMessage flash={flash} />
      </form>
    </section>
  );
};

const EditClientModal: React.FC<{ client: ClientRecord; onClose: () => void }> = ({ client, onClose }) => {
  const { updateClient } = useApp();
  const [name, setName] = useState(client.name);
  const [phone, setPhone] = useState(client.phone);
  const [plate, setPlate] = useState(client.plate);
  const [vehicleType, setVehicleType] = useState<VehicleTypeId>(client.vehicleType ?? 'sedan');
  const [vehicleModel, setVehicleModel] = useState(client.vehicleModel);
  const [birthday, setBirthday] = useState(client.birthday ?? '');
  const { flash, report } = useFlash();

  return (
    <Modal open onClose={onClose} title="Editar cliente" subtitle={client.id} icon={<Pencil className="w-4 h-4 text-red-400" />}>
      <form
        className="space-y-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (report(updateClient(client.id, { name, phone, plate, vehicleType, vehicleModel, birthday }))) onClose();
        }}
      >
        <div>
          <label htmlFor="ec-name" className={LABEL}>Nombre completo</label>
          <input id="ec-name" value={name} onChange={(e) => setName(e.target.value)} className={INPUT} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="ec-plate" className={LABEL}>Placa</label>
            <input id="ec-plate" value={plate} onChange={(e) => setPlate(e.target.value.toUpperCase())} className={`${INPUT} uppercase`} />
          </div>
          <div>
            <label htmlFor="ec-type" className={LABEL}>Tipo de vehículo</label>
            <select id="ec-type" value={vehicleType} onChange={(e) => setVehicleType(e.target.value as VehicleTypeId)} className={SELECT}>
              {VEHICLE_TYPES.map((vt) => (
                <option key={vt.id} value={vt.id}>
                  {vt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="ec-model" className={LABEL}>Modelo</label>
          <input id="ec-model" value={vehicleModel} onChange={(e) => setVehicleModel(e.target.value)} className={INPUT} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="ec-phone" className={LABEL}>Teléfono</label>
            <input id="ec-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={INPUT} />
          </div>
          <div>
            <label htmlFor="ec-bday" className={LABEL}>Cumpleaños</label>
            <input id="ec-bday" type="date" value={birthday} onChange={(e) => setBirthday(e.target.value)} className={INPUT} />
          </div>
        </div>
        <p className="text-[11px] text-zinc-500">Cada cambio queda en la bitácora.</p>
        <FlashMessage flash={flash} />
        <button type="submit" className={`${BTN_PRIMARY} w-full py-2.5 text-[13px]`}>
          Guardar cambios
        </button>
      </form>
    </Modal>
  );
};

const AddDebtModal: React.FC<{ client: ClientRecord; onClose: () => void }> = ({ client, onClose }) => {
  const { addDebt } = useApp();
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const { flash, report } = useFlash();
  return (
    <Modal open onClose={onClose} title="Registrar saldo pendiente" subtitle={client.name} icon={<Plus className="w-4 h-4 text-red-400" />}>
      <form
        className="space-y-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (report(addDebt(client.id, Number(amount.replace(',', '.')), note))) onClose();
        }}
      >
        <div>
          <label htmlFor="ad-amount" className={LABEL}>Monto (R$)</label>
          <input id="ad-amount" type="number" min="0.01" step="0.01" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${INPUT} font-bold`} />
        </div>
        <div>
          <label htmlFor="ad-note" className={LABEL}>Concepto</label>
          <input id="ad-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ej. lavado de flota a crédito" className={INPUT} />
        </div>
        <p className="text-[11px] text-zinc-500">Vence en 7 días. No entra a la caja hasta que se cobre.</p>
        <FlashMessage flash={flash} />
        <button type="submit" className={`${BTN_PRIMARY} w-full py-2.5 text-[13px]`}>
          Guardar saldo
        </button>
      </form>
    </Modal>
  );
};

const PayDebtModal: React.FC<{ client: ClientRecord; onClose: () => void }> = ({ client, onClose }) => {
  const { payDebt } = useApp();
  const [amount, setAmount] = useState(String(client.balanceOwedBrl));
  const [method, setMethod] = useState<PaymentMethod>('pix_brl');
  const { flash, report } = useFlash();
  const value = Number(amount.replace(',', '.'));
  return (
    <Modal open onClose={onClose} title="Cobrar deuda" subtitle={`${client.name} · debe ${formatBrl(client.balanceOwedBrl)}`} icon={<CheckCircle2 className="w-4 h-4 text-emerald-400" />}>
      <form
        className="space-y-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (report(payDebt(client.id, value, method))) onClose();
        }}
      >
        <div>
          <label htmlFor="pd-amount" className={LABEL}>Monto recibido (R$) — puede ser un abono parcial</label>
          <input
            id="pd-amount"
            type="number"
            min="0.01"
            max={client.balanceOwedBrl}
            step="0.01"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className={`${INPUT} font-bold`}
          />
        </div>
        <PaymentMethodPicker value={method} onChange={setMethod} label="¿Cómo pagó?" amountBrl={Number.isFinite(value) ? value : 0} />
        <FlashMessage flash={flash} />
        <button type="submit" className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-bold">
          Registrar cobro
        </button>
      </form>
    </Modal>
  );
};

const StatementModal: React.FC<{ client: ClientRecord; onClose: () => void }> = ({ client, onClose }) => {
  const { data, today } = useApp();
  const history = useMemo(
    () => data.bookings.filter((b) => b.clientId === client.id).sort((a, b) => (a.date === b.date ? b.timeSlot.localeCompare(a.timeSlot) : b.date.localeCompare(a.date))),
    [data.bookings, client.id]
  );

  const exportCsv = () => {
    const csv = toCsv(
      ['ID cliente', 'Nombre', 'Reserva', 'Fecha', 'Hora', 'Servicio', 'Placa', 'Estado', 'Total BRL', 'Pagado', 'Método', 'Sello'],
      history.map((b) => [
        client.id,
        client.name,
        b.id,
        b.date,
        b.timeSlot,
        b.serviceName,
        b.plate,
        STAGE_LABELS[b.stage].label,
        b.totalBrl.toFixed(2),
        b.payment ? 'Sí' : 'No',
        b.payment ? paymentLabel(b.payment.method) : '',
        b.payment?.stampAwarded ? 'Sí' : 'No',
      ])
    );
    downloadFile(`estado-${client.id}.csv`, csv, 'text/csv;charset=utf-8');
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Estado de cuenta"
      subtitle={`${client.name} · ${client.id}`}
      icon={<FileText className="w-4 h-4 text-sky-400" />}
      footer={
        <button onClick={exportCsv} className={`${BTN_PRIMARY} w-full py-2.5 text-[13px] flex items-center justify-center gap-1.5`}>
          <Download className="w-4 h-4" /> Exportar CSV
        </button>
      }
    >
      <div className="space-y-3">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-black/45 border border-zinc-800 p-2">
            <div className="text-[10.5px] text-zinc-500">Sellos</div>
            <div className="font-display font-bold text-[17px] text-white">{client.stamps}/10</div>
          </div>
          <div className="rounded-xl bg-black/45 border border-zinc-800 p-2">
            <div className="text-[10.5px] text-zinc-500">Lavados</div>
            <div className="font-display font-bold text-[17px] text-white">{client.totalWashes}</div>
          </div>
          <div className="rounded-xl bg-black/45 border border-zinc-800 p-2">
            <div className="text-[10.5px] text-zinc-500">Saldo</div>
            <div className={`font-display font-bold text-[15px] ${client.balanceOwedBrl > 0 ? 'text-red-400' : 'text-emerald-400'}`}>
              {formatBrl(client.balanceOwedBrl)}
            </div>
          </div>
        </div>
        <div className="text-[12px] text-zinc-400 space-y-0.5 bg-black/30 rounded-xl p-2.5 border border-zinc-800/80">
          <div>
            <strong className="text-zinc-200">Vehículo:</strong> {client.vehicleModel || '—'} ({client.plate || 'sin placa'})
          </div>
          <div>
            <strong className="text-zinc-200">Nivel:</strong> {client.tier} · {client.points} pts · {client.freeWashesAvailable} lavado(s) gratis
          </div>
          <div>
            <strong className="text-zinc-200">Última visita:</strong> {formatLastVisit(client.lastVisit, today)}
          </div>
        </div>
        <div className="space-y-1.5">
          {history.length === 0 ? (
            <p className="text-[12px] text-zinc-500 text-center py-3">Sin servicios registrados.</p>
          ) : (
            history.slice(0, 20).map((b) => (
              <div key={b.id} className="rounded-xl bg-zinc-900/70 border border-zinc-800 px-2.5 py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[12px] font-bold text-white truncate">{b.serviceName}</div>
                  <div className="text-[11px] text-zinc-400">
                    {formatDateShort(b.date)} {b.timeSlot} · {STAGE_LABELS[b.stage].short}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-[12px] font-bold text-white">{formatBrl(b.totalBrl)}</div>
                  <div className={`text-[10.5px] font-bold ${b.payment ? 'text-emerald-400' : 'text-amber-300'}`}>{b.payment ? 'Pagado' : 'Por cobrar'}</div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </Modal>
  );
};

type ModalState = { kind: 'edit' | 'addDebt' | 'payDebt' | 'statement'; clientId: string } | null;

export const ClientsScreen: React.FC = () => {
  const { data, today, can, remindDebt, sendBirthdayGreeting } = useApp();
  const { clients, birthdayPromo } = data;
  const [filter, setFilter] = useState<Filter>('todos');
  const [query, setQuery] = useState('');
  const [modal, setModal] = useState<ModalState>(null);
  const { flash, report } = useFlash();

  const canManageClients = can('canManageClients');
  const canManageDebts = can('canManageDebts');
  const thisYear = yearOf(today);

  const birthdayClients = useMemo(() => clients.filter((c) => isBirthdayOn(c.birthday, today)), [clients, today]);
  const delinquent = useMemo(() => clients.filter((c) => c.balanceOwedBrl > 0), [clients]);
  const totalDebtBrl = delinquent.reduce((s, c) => s + c.balanceOwedBrl, 0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const qDigits = normalizePhone(q);
    return clients.filter((c) => {
      const fOk =
        filter === 'todos' ||
        (filter === 'morosos' && c.balanceOwedBrl > 0) ||
        (filter === 'aldia' && c.balanceOwedBrl <= 0) ||
        (filter === 'cumpleanos' && isBirthdayOn(c.birthday, today)) ||
        (filter === 'vip' && c.tier === 'Campeón Pro');
      const qOk =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        c.plate.toLowerCase().includes(q) ||
        c.vehicleModel.toLowerCase().includes(q) ||
        (qDigits.length >= 4 && normalizePhone(c.phone).includes(qDigits));
      return fOk && qOk;
    });
  }, [clients, filter, query, today]);

  const modalClient = modal ? clients.find((c) => c.id === modal.clientId) ?? null : null;
  const closeModal = () => setModal(null);

  return (
    <div className="px-3.5 py-3.5 space-y-3.5">
      <div>
        <h1 className="font-display font-bold text-[20px] text-white leading-tight">Clientes</h1>
        <p className="text-[12px] text-zinc-400 mt-0.5">
          {clients.length} registrados · {delinquent.length} morosos · {clients.length - delinquent.length} al día
        </p>
      </div>

      {can('canEditBirthdayPromo') && <BirthdayPromoEditor birthdayCount={birthdayClients.length} />}

      {delinquent.length > 0 && (
        <div className="rounded-2xl bg-red-950/30 border border-red-500/40 p-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
            <div>
              <div className="text-[12.5px] font-bold text-white">
                {delinquent.length} cliente{delinquent.length === 1 ? ' moroso' : 's morosos'}
              </div>
              <div className="text-[11px] text-red-200/80">
                Total por cobrar: <strong>{formatBrl(totalDebtBrl)}</strong>
              </div>
            </div>
          </div>
          <button onClick={() => setFilter('morosos')} className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-[12px] font-bold shrink-0">
            Ver
          </button>
        </div>
      )}

      <div className="relative">
        <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden />
        <input
          type="search"
          aria-label="Buscar cliente"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Nombre, ID (EKP…), placa, teléfono…"
          className="w-full rounded-xl bg-zinc-900/90 border border-zinc-800 pl-9 pr-3 py-2 text-[13px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500"
        />
      </div>

      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {(
          [
            { id: 'todos', label: `Todos (${clients.length})` },
            { id: 'morosos', label: `Morosos (${delinquent.length})` },
            { id: 'aldia', label: `Al día (${clients.length - delinquent.length})` },
            { id: 'cumpleanos', label: `Cumpleaños (${birthdayClients.length})` },
            { id: 'vip', label: 'Campeón Pro' },
          ] as const
        ).map((f) => (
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

      <FlashMessage flash={flash} />

      <div className="space-y-2" data-tour="clients-list">
        {filtered.length === 0 && <EmptyState icon={<Users className="w-8 h-8" />} title="Ningún cliente coincide" />}
        {filtered.map((cl) => {
          const owed = cl.balanceOwedBrl > 0;
          const bday = isBirthdayOn(cl.birthday, today);
          const greeted = cl.birthdayGreetedYear === thisYear;
          return (
            <article
              key={cl.id}
              className={`rounded-2xl border p-3 space-y-2 ${
                bday ? 'bg-pink-950/15 border-pink-500/40' : owed ? 'bg-red-950/15 border-red-500/35' : 'bg-[#121216] border-zinc-800'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2 className="text-[13.5px] font-bold text-white truncate">{cl.name}</h2>
                    {bday && (
                      <span className="px-1.5 py-0.5 rounded bg-pink-500/25 border border-pink-400/40 text-[10.5px] font-bold text-pink-200">Cumple hoy</span>
                    )}
                    {/* «Al día» ya se ve a la derecha; aquí solo se marca al moroso. */}
                    {owed && (
                      <span className="px-1.5 py-0.5 rounded text-[10.5px] font-bold border shrink-0 bg-red-500/15 border-red-500/40 text-red-300">Moroso</span>
                    )}
                    <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-[10.5px] font-bold text-zinc-300 shrink-0">{cl.tier}</span>
                  </div>
                  <div className="text-[11.5px] text-zinc-400 mt-0.5 truncate">
                    <span className="font-mono text-zinc-300">{cl.id}</span> · {cl.vehicleModel || 'Vehículo'} · <strong className="text-zinc-200">{cl.plate || '—'}</strong>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-zinc-500 mt-0.5">
                    <span className="inline-flex items-center gap-1">
                      <Phone className="w-3 h-3" aria-hidden />
                      {cl.phone || '—'}
                    </span>
                    <span aria-hidden>•</span>
                    <span>{cl.stamps}/10 sellos</span>
                    <span aria-hidden>•</span>
                    <span>{formatLastVisit(cl.lastVisit, today)}</span>
                  </div>
                </div>
                {owed ? (
                  <div className="text-right shrink-0">
                    <div className="text-[13.5px] font-display font-bold text-red-400">{formatBrl(cl.balanceOwedBrl)}</div>
                    {cl.dueDate && <div className="text-[10.5px] text-zinc-500">vence {formatDateShort(cl.dueDate)}</div>}
                  </div>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-[11px] font-bold text-emerald-300 shrink-0">Al día</span>
                )}
              </div>

              {cl.notes && <p className="text-[11.5px] text-zinc-400 bg-black/30 rounded-lg px-2.5 py-1.5 border border-zinc-800/80">{cl.notes}</p>}

              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-zinc-800/80">
                {bday && canManageClients && (
                  <button
                    disabled={greeted}
                    onClick={() => report(sendBirthdayGreeting(cl.id), `Felicitación enviada a ${cl.name}.`)}
                    className="flex-1 py-1.5 rounded-lg text-[12px] font-bold flex items-center justify-center gap-1 bg-pink-600 hover:bg-pink-500 text-white disabled:bg-pink-950/50 disabled:text-pink-200/70"
                  >
                    <Send className="w-3 h-3" />
                    {greeted ? 'Ya felicitado este año' : birthdayPromo.enabled ? `Felicitar (-${birthdayPromo.discountPercent}%)` : 'Felicitar'}
                  </button>
                )}
                {canManageDebts && owed && (
                  <>
                    <button
                      onClick={() => report(remindDebt(cl.id), `Recordatorio enviado a ${cl.name}.`)}
                      className="flex-1 py-1.5 rounded-lg bg-red-600/20 border border-red-500/40 text-red-300 text-[12px] font-bold flex items-center justify-center gap-1"
                    >
                      <Bell className="w-3 h-3" /> Recordar
                    </button>
                    <button
                      onClick={() => setModal({ kind: 'payDebt', clientId: cl.id })}
                      className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[12px] font-bold flex items-center justify-center gap-1"
                    >
                      <CheckCircle2 className="w-3 h-3" /> Cobrar
                    </button>
                  </>
                )}
                {canManageDebts && (
                  <button
                    onClick={() => setModal({ kind: 'addDebt', clientId: cl.id })}
                    className="py-1.5 px-2.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 text-[12px] font-semibold flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Saldo
                  </button>
                )}
                {canManageClients && (
                  <button
                    onClick={() => setModal({ kind: 'edit', clientId: cl.id })}
                    className="py-1.5 px-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[12px] font-semibold flex items-center gap-1 ml-auto"
                  >
                    <Pencil className="w-3 h-3" /> Editar
                  </button>
                )}
                <button
                  onClick={() => setModal({ kind: 'statement', clientId: cl.id })}
                  className="py-1.5 px-2 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-zinc-300 text-[12px] font-semibold flex items-center gap-1"
                >
                  <FileText className="w-3 h-3 text-sky-400" /> Estado
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {modal && modalClient && modal.kind === 'edit' && <EditClientModal client={modalClient} onClose={closeModal} />}
      {modal && modalClient && modal.kind === 'addDebt' && <AddDebtModal client={modalClient} onClose={closeModal} />}
      {modal && modalClient && modal.kind === 'payDebt' && <PayDebtModal client={modalClient} onClose={closeModal} />}
      {modal && modalClient && modal.kind === 'statement' && <StatementModal client={modalClient} onClose={closeModal} />}
    </div>
  );
};
