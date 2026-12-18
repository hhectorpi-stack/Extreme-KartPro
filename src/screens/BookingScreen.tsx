import React, { useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  Cake,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  Gift,
  Pencil,
  Search,
  Tag,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import { PaymentMethodPicker } from '../components/PaymentMethodPicker';
import { BTN_PRIMARY, BTN_SECONDARY, INPUT, LABEL, SELECT } from '../components/styles';
import { EmptyState, FlashMessage, Modal, PaymentBadge } from '../components/ui';
import { useApp } from '../context/app-context';
import { ADDONS_CATALOG, STAGE_LABELS, TIME_SLOTS, VEHICLE_TYPES, vehicleMultiplier } from '../data/catalog';
import { useFlash } from '../hooks/useFlash';
import { checkDynamicCoupon, couponValueLabel, normalizeCode } from '../lib/coupons';
import { addDaysLocal, formatDateShort } from '../lib/dates';
import { firstOpenSlot, slotState } from '../lib/queue';
import { convertFromBrl, formatBrl, formatUsd, formatVes } from '../services/currencyService';
import { quoteBooking } from '../state/bookingQuote';
import { bookingsForViewer } from '../state/selectors';
import type { Booking, ClientRecord, PaymentMethod, VehicleTypeId } from '../types';

const STEP_TITLE = 'text-[12px] font-bold uppercase tracking-wider text-zinc-300';

/** Buscador de clientes para el personal (nombre, ID, placa o teléfono). */
const ClientPicker: React.FC<{
  clients: ClientRecord[];
  selected: ClientRecord | null;
  onSelect: (c: ClientRecord | null) => void;
  ownerName: string;
  onOwnerName: (v: string) => void;
}> = ({ clients, selected, onSelect, ownerName, onOwnerName }) => {
  const [q, setQ] = useState('');
  const results = useMemo(() => {
    const term = q.trim().toUpperCase();
    if (term.length < 2) return [];
    const digits = term.replace(/\D/g, '');
    return clients
      .filter(
        (c) =>
          c.name.toUpperCase().includes(term) ||
          c.id.includes(term.replace(/[\s-]/g, '')) ||
          c.savedPlates.some((p) => p.includes(term.replace(/[\s-]/g, ''))) ||
          (digits.length >= 4 && c.phone.replace(/\D/g, '').includes(digits))
      )
      .slice(0, 5);
  }, [clients, q]);

  if (selected) {
    return (
      <div className="rounded-xl bg-zinc-900 border border-zinc-700 px-3 py-2 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[13px] font-bold text-white truncate">{selected.name}</div>
          <div className="text-[11px] text-zinc-400 font-mono">{selected.id}</div>
        </div>
        <button type="button" onClick={() => onSelect(null)} className="text-[12px] font-bold text-red-300 shrink-0">
          Cambiar
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
        <label htmlFor="bk-client-q" className="sr-only">Buscar cliente</label>
        <input
          id="bk-client-q"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar por nombre, ID, placa o teléfono"
          className={`${INPUT} pl-9`}
          autoComplete="off"
        />
      </div>
      {results.length > 0 && (
        <ul className="rounded-xl border border-zinc-800 divide-y divide-zinc-800 overflow-hidden">
          {results.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => {
                  onSelect(c);
                  setQ('');
                }}
                className="w-full text-left px-3 py-2 bg-zinc-950 hover:bg-zinc-900 text-[12.5px]"
              >
                <span className="font-semibold text-white">{c.name}</span>{' '}
                <span className="text-zinc-500 font-mono">
                  {c.id} · {c.plate}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div>
        <label htmlFor="bk-owner" className={LABEL}>…o cliente sin registro (no suma sellos)</label>
        <input id="bk-owner" value={ownerName} onChange={(e) => onOwnerName(e.target.value)} placeholder="Nombre del cliente" className={INPUT} />
      </div>
    </div>
  );
};

const BookingForm: React.FC<{ onCreated: (b: Booking) => void }> = ({ onCreated }) => {
  const { data, me, isStaff, today, nowMinutes, rates, createBooking, preselectedServiceId, clearPreselectedService } = useApp();
  const services = data.services;

  const [staffClient, setStaffClient] = useState<ClientRecord | null>(null);
  const [ownerName, setOwnerName] = useState('');
  const client = isStaff ? staffClient : me;

  const [vehicleType, setVehicleType] = useState<VehicleTypeId>(me?.vehicleType ?? 'sedan');
  const [serviceId, setServiceId] = useState<string>(preselectedServiceId ?? services[0]?.id ?? '');
  const [addonIds, setAddonIds] = useState<string[]>([]);
  const [date, setDate] = useState(today);
  const [slotChoice, setSlotChoice] = useState<string | null>(null);
  const [plate, setPlate] = useState(me?.plate || me?.savedPlates[0] || '');
  const [vehicleModel, setVehicleModel] = useState(me?.vehicleModel ?? '');
  const [vehicleColor, setVehicleColor] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix_brl');
  const [notes, setNotes] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [couponCode, setCouponCode] = useState<string | null>(null);
  const [couponMsg, setCouponMsg] = useState<string | null>(null);
  const [useFreeWash, setUseFreeWash] = useState(false);
  const { flash, report } = useFlash(6000);

  useEffect(() => {
    if (preselectedServiceId) clearPreselectedService();
  }, [preselectedServiceId, clearPreselectedService]);

  const pickClient = (c: ClientRecord | null) => {
    setStaffClient(c);
    setUseFreeWash(false);
    setCouponCode(null);
    if (c) {
      setPlate(c.plate || c.savedPlates[0] || '');
      setVehicleModel(c.vehicleModel);
      if (c.vehicleType) setVehicleType(c.vehicleType);
    }
  };

  // Si el horario elegido ya no está libre (cambió la fecha o pasó la hora), se toma el primero libre.
  const slotOk = slotChoice && slotState(data.bookings, date, slotChoice, today, nowMinutes) === 'free';
  const timeSlot = slotOk ? slotChoice : firstOpenSlot(data.bookings, TIME_SLOTS, date, today, nowMinutes);

  const quote = quoteBooking(
    data,
    { clientId: client?.id ?? null, serviceId, addonIds, vehicleType, date, useFreeWash, couponCode },
    today
  );
  const pricing = quote.pricing;
  const totals = pricing ? convertFromBrl(pricing.totalBrl, rates) : null;
  const multiplier = vehicleMultiplier(vehicleType);

  const applyCoupon = () => {
    const check = checkDynamicCoupon(data.dynamicCoupons, couponInput, { today, serviceId, clientId: client?.id ?? null });
    if (check.ok) {
      setCouponCode(check.coupon.code);
      setCouponMsg(`Cupón ${check.coupon.code} aplicado (${couponValueLabel(check.coupon)}).`);
    } else {
      setCouponCode(null);
      setCouponMsg(check.error);
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!timeSlot) {
      report({ ok: false, error: 'No quedan horarios libres ese día. Elige otra fecha.' });
      return;
    }
    const res = createBooking({
      clientId: isStaff ? staffClient?.id ?? null : null,
      ownerName,
      serviceId,
      addonIds,
      vehicleType,
      plate,
      vehicleModel,
      vehicleColor,
      date,
      timeSlot,
      paymentMethod,
      couponCode,
      useFreeWash: useFreeWash && quote.freeWashEligible,
      notes,
    });
    if (!report(res)) return;
    if (res.ok) {
      setAddonIds([]);
      setNotes('');
      setCouponCode(null);
      setCouponInput('');
      setCouponMsg(null);
      setUseFreeWash(false);
      setSlotChoice(null);
      onCreated(res.booking);
    }
  };

  if (services.length === 0) {
    return <EmptyState title="Todavía no hay servicios cargados" hint="El administrador debe cargar el menú de servicios." />;
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {isStaff && (
        <section className="space-y-2">
          <h2 className={STEP_TITLE}>Cliente</h2>
          <ClientPicker clients={data.clients} selected={staffClient} onSelect={pickClient} ownerName={ownerName} onOwnerName={setOwnerName} />
        </section>
      )}

      <section className="space-y-2">
        <h2 className={STEP_TITLE}>1. Tipo de vehículo</h2>
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Tipo de vehículo">
          {VEHICLE_TYPES.map((vt) => {
            const active = vt.id === vehicleType;
            return (
              <button
                type="button"
                key={vt.id}
                role="radio"
                aria-checked={active}
                onClick={() => setVehicleType(vt.id)}
                className={`rounded-xl border p-2.5 text-left transition-all ${
                  active ? 'bg-red-600/15 border-red-500 text-white' : 'bg-[#121216] border-zinc-800 text-zinc-300 hover:border-zinc-700'
                }`}
              >
                <div className="text-[12.5px] font-bold leading-tight">{vt.label}</div>
                <div className={`text-[10.5px] mt-0.5 ${active ? 'text-red-300' : 'text-zinc-500'}`}>×{vt.multiplier.toFixed(2)}</div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-2">
        <h2 className={STEP_TITLE}>
          <label htmlFor="bk-service">2. Servicio principal</label>
        </h2>
        <select
          id="bk-service"
          value={serviceId}
          onChange={(e) => {
            setServiceId(e.target.value);
            setUseFreeWash(false);
          }}
          className={SELECT}
        >
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} — {formatBrl(s.priceBrl * multiplier)} ({s.durationMin} min)
            </option>
          ))}
        </select>
      </section>

      <section className="space-y-2">
        <h2 className={STEP_TITLE}>3. Extras opcionales</h2>
        <div className="grid grid-cols-2 gap-2">
          {ADDONS_CATALOG.map((addon) => {
            const selected = addonIds.includes(addon.id);
            return (
              <button
                type="button"
                key={addon.id}
                role="checkbox"
                aria-checked={selected}
                onClick={() => setAddonIds((prev) => (prev.includes(addon.id) ? prev.filter((x) => x !== addon.id) : [...prev, addon.id]))}
                className={`rounded-xl border p-2.5 text-left transition-all flex items-start justify-between gap-1.5 ${
                  selected ? 'bg-red-600/15 border-red-500 text-white' : 'bg-[#121216] border-zinc-800 text-zinc-300'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-[12px] font-bold leading-tight">{addon.name}</div>
                  <div className="text-[11px] text-red-400 font-semibold mt-0.5">+{formatBrl(addon.priceBrl)}</div>
                </div>
                <span
                  className={`h-4 w-4 rounded-md border flex items-center justify-center shrink-0 mt-0.5 ${
                    selected ? 'bg-red-600 border-red-500 text-white' : 'border-zinc-700'
                  }`}
                >
                  {selected && <Check className="w-3 h-3 stroke-[3]" />}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-2">
        <h2 className={STEP_TITLE}>
          <label htmlFor="bk-date">4. Fecha y horario</label>
        </h2>
        <input
          id="bk-date"
          type="date"
          value={date}
          min={today}
          max={addDaysLocal(today, 60)}
          onChange={(e) => setDate(e.target.value || today)}
          className={INPUT}
        />
        <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="Horario">
          {TIME_SLOTS.map((slot) => {
            const state = slotState(data.bookings, date, slot, today, nowMinutes);
            const active = slot === timeSlot;
            const disabled = state !== 'free';
            return (
              <button
                type="button"
                key={slot}
                role="radio"
                aria-checked={active}
                disabled={disabled}
                onClick={() => setSlotChoice(slot)}
                className={`py-2 rounded-lg text-[12px] font-bold border transition-all ${
                  active
                    ? 'bg-red-600 border-red-500 text-white'
                    : disabled
                      ? 'bg-zinc-950 border-zinc-900 text-zinc-600 line-through'
                      : 'bg-[#121216] border-zinc-800 text-zinc-300 hover:border-zinc-700'
                }`}
                aria-label={`${slot}${state === 'full' ? ', lleno' : state === 'past' ? ', ya pasó' : ''}`}
              >
                {slot}
                {state === 'full' && <span className="block text-[10.5px] font-semibold no-underline">Lleno</span>}
              </button>
            );
          })}
        </div>
        {!timeSlot && <p className="text-[12px] text-amber-300">No quedan horarios libres ese día. Elige otra fecha.</p>}
      </section>

      <section className="space-y-2">
        <h2 className={STEP_TITLE}>5. Vehículo</h2>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="bk-plate" className="sr-only">Placa</label>
            <input
              id="bk-plate"
              value={plate}
              onChange={(e) => setPlate(e.target.value.toUpperCase())}
              placeholder="Placa (ej. AB123CD)"
              className={`${INPUT} uppercase`}
              list="bk-plates"
            />
            {client && client.savedPlates.length > 0 && (
              <datalist id="bk-plates">
                {client.savedPlates.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            )}
          </div>
          <div>
            <label htmlFor="bk-color" className="sr-only">Color</label>
            <input id="bk-color" value={vehicleColor} onChange={(e) => setVehicleColor(e.target.value)} placeholder="Color (opcional)" className={INPUT} />
          </div>
        </div>
        <label htmlFor="bk-model" className="sr-only">Marca y modelo</label>
        <input id="bk-model" value={vehicleModel} onChange={(e) => setVehicleModel(e.target.value)} placeholder="Marca y modelo (ej. Toyota Corolla)" className={INPUT} />
        <label htmlFor="bk-notes" className="sr-only">Observaciones</label>
        <textarea
          id="bk-notes"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Observaciones (opcional): barro en alfombras, silla de bebé…"
          className={`${INPUT} resize-none`}
        />
      </section>

      <section className="space-y-2">
        <h2 className={`${STEP_TITLE} flex items-center gap-1.5`}>
          <Tag className="w-3.5 h-3.5 text-red-400" />
          <label htmlFor="bk-coupon">Cupón (opcional)</label>
        </h2>
        {couponCode && !quote.couponError ? (
          <div className="rounded-xl bg-emerald-950/35 border border-emerald-500/35 px-3 py-2 flex items-center justify-between text-[12px] text-emerald-200">
            <span>
              Cupón <strong>{couponCode}</strong> aplicado
            </span>
            <button type="button" onClick={() => setCouponCode(null)} aria-label="Quitar cupón" className="text-emerald-300">
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="flex gap-2">
            <input
              id="bk-coupon"
              value={couponInput}
              onChange={(e) => setCouponInput(normalizeCode(e.target.value))}
              placeholder="Ej. EXTREME10"
              className={`${INPUT} uppercase flex-1`}
            />
            <button type="button" onClick={applyCoupon} className={`${BTN_SECONDARY} px-3.5 text-[12px]`}>
              Aplicar
            </button>
          </div>
        )}
        {(quote.couponError || (couponMsg && !couponCode)) && (
          <p className="text-[12px] text-red-400" role="alert">
            {quote.couponError ?? couponMsg}
          </p>
        )}
      </section>

      <section className="space-y-2">
        <PaymentMethodPicker value={paymentMethod} onChange={setPaymentMethod} label="6. ¿Cómo piensas pagar?" />
        <p className="text-[11.5px] text-zinc-500">El pago se hace en el local; tu sello se suma cuando caja lo confirma.</p>
      </section>

      <div className="rounded-2xl bg-gradient-to-br from-zinc-900 to-black border border-red-500/35 p-3.5 space-y-2.5">
        {quote.freeWashEligible && (
          <button
            type="button"
            role="switch"
            aria-checked={useFreeWash}
            onClick={() => setUseFreeWash((v) => !v)}
            className={`w-full rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-left transition-all ${
              useFreeWash ? 'bg-amber-400/15 border-amber-400/60 text-amber-100' : 'bg-zinc-900/70 border-zinc-700 text-zinc-300'
            }`}
          >
            <span className="flex items-center gap-2 text-[12px] font-bold">
              <Gift className="w-4 h-4 text-amber-300 shrink-0" />
              Usar 1 lavado gratis ({client?.freeWashesAvailable} disponible{client?.freeWashesAvailable === 1 ? '' : 's'})
            </span>
            <span className="text-[11.5px] font-bold">{useFreeWash && pricing ? `-${formatBrl(pricing.freeWashDiscountBrl)}` : 'Usar'}</span>
          </button>
        )}
        {pricing && pricing.birthdayDiscountBrl > 0 && (
          <div className="flex items-center justify-between text-[12px] bg-pink-950/40 border border-pink-500/45 rounded-xl px-3 py-1.5 text-pink-100">
            <span className="flex items-center gap-1.5">
              <Cake className="w-4 h-4 text-pink-300" /> Cumpleaños -{pricing.birthdayPercent}%
            </span>
            <span className="font-bold">-{formatBrl(pricing.birthdayDiscountBrl)}</span>
          </div>
        )}
        {pricing && pricing.couponDiscountBrl > 0 && pricing.coupon && (
          <div className="flex items-center justify-between text-[12px] bg-emerald-950/35 border border-emerald-500/35 rounded-xl px-3 py-1.5 text-emerald-200">
            <span>
              Cupón <strong>{pricing.coupon.code}</strong>
            </span>
            <span className="font-bold">-{formatBrl(pricing.couponDiscountBrl)}</span>
          </div>
        )}
        <div className="flex items-center justify-between text-[12px] text-zinc-400">
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-red-400" />
            Tiempo estimado: {quote.estimatedMin} min
          </span>
          <span>{timeSlot ? `${date === today ? 'Hoy' : formatDateShort(date)} ${timeSlot}` : 'Sin horario'}</span>
        </div>
        {totals && (
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: 'Reais', value: formatBrl(totals.brl), cls: 'text-white' },
              { label: 'Dólares', value: formatUsd(totals.usd), cls: 'text-emerald-400' },
              { label: 'Bolívares', value: formatVes(totals.ves), cls: 'text-red-400' },
            ].map((t) => (
              <div key={t.label} className="rounded-xl bg-black/50 border border-zinc-800 p-2 text-center">
                <div className="text-[10.5px] text-zinc-500">{t.label}</div>
                <div className={`font-display font-bold text-[14px] mt-0.5 ${t.cls}`}>{t.value}</div>
              </div>
            ))}
          </div>
        )}
        <FlashMessage flash={flash} />
        <button
          type="submit"
          disabled={!timeSlot}
          className={`${BTN_PRIMARY} w-full py-3 font-display text-[14px] tracking-wide uppercase flex items-center justify-center gap-2`}
        >
          <CalendarClock className="w-4 h-4" />
          Confirmar reserva
        </button>
      </div>
    </form>
  );
};

const EditVehicleModal: React.FC<{ booking: Booking; onClose: () => void }> = ({ booking, onClose }) => {
  const { updateBookingVehicle } = useApp();
  const [plate, setPlate] = useState(booking.plate);
  const [model, setModel] = useState(booking.vehicleModel);
  const [type, setType] = useState<VehicleTypeId>(booking.vehicleType);
  const { flash, report } = useFlash();
  const locked = !!booking.payment;

  return (
    <Modal open onClose={onClose} title="Editar vehículo" subtitle={`#${booking.id}`} icon={<Pencil className="w-4 h-4 text-red-400" />}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (report(updateBookingVehicle(booking.id, { plate, vehicleModel: model, vehicleType: type }))) onClose();
        }}
      >
        <div>
          <label htmlFor="ev-plate" className={LABEL}>Placa</label>
          <input id="ev-plate" value={plate} onChange={(e) => setPlate(e.target.value.toUpperCase())} className={`${INPUT} uppercase`} />
        </div>
        <div>
          <label htmlFor="ev-model" className={LABEL}>Marca y modelo</label>
          <input id="ev-model" value={model} onChange={(e) => setModel(e.target.value)} className={INPUT} />
        </div>
        <div>
          <label htmlFor="ev-type" className={LABEL}>Tipo de vehículo</label>
          <select id="ev-type" value={type} disabled={locked} onChange={(e) => setType(e.target.value as VehicleTypeId)} className={SELECT}>
            {VEHICLE_TYPES.map((vt) => (
              <option key={vt.id} value={vt.id}>
                {vt.label} (×{vt.multiplier})
              </option>
            ))}
          </select>
          <p className="text-[11.5px] text-zinc-500 mt-1">
            {locked ? 'El pago ya fue confirmado: el tipo no se puede cambiar.' : 'Si cambias el tipo, el total se recalcula.'}
          </p>
        </div>
        <FlashMessage flash={flash} />
        <button type="submit" className={`${BTN_PRIMARY} w-full py-2.5 text-[13px]`}>
          Guardar (queda en bitácora)
        </button>
      </form>
    </Modal>
  );
};

const BookingCard: React.FC<{ booking: Booking; onEdit: (b: Booking) => void }> = ({ booking: bk, onEdit }) => {
  const { isStaff, can, today, cancelBooking, setReceiptBookingId, setPaymentBookingId, navigate } = useApp();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const { flash, report } = useFlash();
  const isDone = bk.stage === 'entregado';
  const isReady = bk.stage === 'listo';
  const canCancel = !bk.payment && !isDone && (isStaff ? can('canManageQueue') : bk.stage === 'en_espera');

  return (
    <article className={`rounded-2xl border p-3.5 space-y-2.5 ${isReady ? 'bg-emerald-950/20 border-emerald-500/45' : 'bg-[#121216] border-zinc-800'}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-wider text-red-400">
            #{bk.id} · {bk.date === today ? 'Hoy' : formatDateShort(bk.date)} · {bk.isWalkIn ? `llegada ${bk.timeSlot}` : bk.timeSlot}
          </div>
          <h3 className="font-display font-bold text-[15px] text-white mt-0.5">{bk.serviceName}</h3>
          <p className="text-[12px] text-zinc-400">
            {isStaff && <span className="text-zinc-200 font-semibold">{bk.ownerName} · </span>}
            {bk.vehicleModel}
            {bk.vehicleColor ? ` (${bk.vehicleColor})` : ''} · <strong className="text-zinc-200 font-mono">{bk.plate}</strong>
          </p>
        </div>
        <span
          className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold shrink-0 ${
            isReady
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
              : isDone
                ? 'bg-zinc-800 text-zinc-400'
                : 'bg-red-600/20 text-red-300 border border-red-500/35'
          }`}
        >
          {STAGE_LABELS[bk.stage].short}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-1 text-[11.5px] bg-black/35 rounded-xl px-2.5 py-2 border border-zinc-800/80">
        <span className="font-bold text-white">{formatBrl(bk.totalBrl)}</span>
        <span className="text-emerald-400 font-semibold">{formatUsd(bk.totalUsd)}</span>
        <span className="text-red-400 font-semibold">{formatVes(bk.totalVes)}</span>
        <PaymentBadge paid={!!bk.payment} />
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          onClick={() => setReceiptBookingId(bk.id)}
          className="text-[11.5px] font-bold text-zinc-300 hover:text-white flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800"
        >
          <FileText className="w-3.5 h-3.5 text-red-400" />
          Comprobante
        </button>
        {can('canConfirmPayments') && !bk.payment && (
          <button
            onClick={() => setPaymentBookingId(bk.id)}
            className="text-[11.5px] font-bold text-white flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500"
          >
            <BadgeCheck className="w-3.5 h-3.5" />
            Confirmar pago
          </button>
        )}
        {isStaff && can('canManageQueue') && !isDone && bk.date <= today && (
          <button onClick={() => navigate('cola')} className="text-[11.5px] font-bold text-zinc-300 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800">
            Gestionar en cola
          </button>
        )}
        <span className="flex-1" />
        {isStaff && can('canManageQueue') && !isDone && (
          <button
            onClick={() => onEdit(bk)}
            aria-label="Editar vehículo o placa"
            className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white"
          >
            <Pencil className="w-4 h-4" />
          </button>
        )}
        {canCancel &&
          (confirmCancel ? (
            <span className="flex items-center gap-1">
              <button
                onClick={() => report(cancelBooking(bk.id))}
                className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-[11.5px] font-bold"
              >
                Sí, cancelar
              </button>
              <button onClick={() => setConfirmCancel(false)} className="px-2.5 py-1.5 rounded-lg bg-zinc-800 text-zinc-200 text-[11.5px] font-bold">
                No
              </button>
            </span>
          ) : (
            <button
              onClick={() => setConfirmCancel(true)}
              aria-label="Cancelar reserva"
              className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-500 hover:text-red-400"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          ))}
      </div>
      <FlashMessage flash={flash} />
    </article>
  );
};

export const BookingScreen: React.FC = () => {
  const { data, session, isStaff, me, setLoginOpen, preselectedServiceId } = useApp();
  const [view, setView] = useState<'nueva' | 'lista'>(preselectedServiceId ? 'nueva' : isStaff ? 'lista' : 'nueva');
  const [justBooked, setJustBooked] = useState<Booking | null>(null);
  const [editing, setEditing] = useState<Booking | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const visible = useMemo(() => bookingsForViewer(data.bookings, session), [data.bookings, session]);
  const active = useMemo(
    () =>
      visible
        .filter((b) => b.stage !== 'entregado')
        .sort((a, b) => (a.date + a.timeSlot).localeCompare(b.date + b.timeSlot)),
    [visible]
  );
  const history = useMemo(
    () =>
      visible
        .filter((b) => b.stage === 'entregado')
        .sort((a, b) => (b.deliveredAt ?? b.createdAt).localeCompare(a.deliveredAt ?? a.createdAt))
        .slice(0, 30),
    [visible]
  );

  if (!isStaff && !me) {
    return (
      <div className="px-3.5 py-6">
        <EmptyState
          icon={<UserRound className="w-8 h-8" />}
          title="Entra para reservar"
          hint="Con tu teléfono creamos tu tarjeta de miembro y ves tus reservas."
          action={
            <button onClick={() => setLoginOpen(true)} className={`${BTN_PRIMARY} px-4 py-2 text-[13px]`}>
              Entrar
            </button>
          }
        />
      </div>
    );
  }

  return (
    <div className="px-3.5 py-3.5 space-y-3.5">
      <div className="grid grid-cols-2 gap-1.5 bg-zinc-900/90 border border-zinc-800 rounded-xl p-1" role="tablist">
        <button
          role="tab"
          aria-selected={view === 'nueva'}
          onClick={() => setView('nueva')}
          className={`py-2 rounded-lg text-[12.5px] font-bold transition-all ${view === 'nueva' ? 'bg-red-600 text-white shadow' : 'text-zinc-400 hover:text-zinc-200'}`}
        >
          Nueva reserva
        </button>
        <button
          role="tab"
          aria-selected={view === 'lista'}
          onClick={() => setView('lista')}
          className={`py-2 rounded-lg text-[12.5px] font-bold transition-all flex items-center justify-center gap-1.5 ${
            view === 'lista' ? 'bg-red-600 text-white shadow' : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          {isStaff ? 'Reservas' : 'Mis reservas'}
          <span className={`px-1.5 rounded-full text-[10.5px] ${view === 'lista' ? 'bg-black/30 text-white' : 'bg-zinc-800 text-zinc-300'}`}>
            {active.length}
          </span>
        </button>
      </div>

      {view === 'nueva' ? (
        <BookingForm
          onCreated={(b) => {
            setJustBooked(b);
            setView('lista');
          }}
        />
      ) : (
        <div className="space-y-3">
          {justBooked && (
            <div role="status" className="rounded-2xl bg-emerald-950/40 border border-emerald-500/40 p-3 text-[12px] text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                Reserva <strong>#{justBooked.id}</strong> creada para el {formatDateShort(justBooked.date)} a las {justBooked.timeSlot}.
              </span>
            </div>
          )}
          {active.length === 0 ? (
            <EmptyState
              title={isStaff ? 'No hay reservas activas' : 'No tienes reservas activas'}
              hint="Agenda un lavado en segundos."
              action={
                <button onClick={() => setView('nueva')} className={`${BTN_PRIMARY} px-4 py-2 text-[13px]`}>
                  Reservar ahora
                </button>
              }
            />
          ) : (
            active.map((bk) => <BookingCard key={bk.id} booking={bk} onEdit={setEditing} />)
          )}

          {history.length > 0 && (
            <div className="pt-1">
              <button onClick={() => setShowHistory((v) => !v)} className="text-[12px] font-bold text-zinc-400 hover:text-zinc-200" aria-expanded={showHistory}>
                {showHistory ? 'Ocultar historial' : `Ver historial (${history.length})`}
              </button>
              {showHistory && (
                <div className="space-y-3 mt-2">
                  {history.map((bk) => (
                    <BookingCard key={bk.id} booking={bk} onEdit={setEditing} />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {editing && <EditVehicleModal booking={editing} onClose={() => setEditing(null)} />}
    </div>
  );
};
