import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Cake,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  Pencil,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ADDONS_CATALOG,
  PAYMENT_METHODS,
  STAGE_LABELS,
  STAGE_ORDER,
  TIME_SLOTS,
  VEHICLE_TYPES,
} from '../data/catalog';
import {
  convertFromBrl,
  formatBrl,
  formatUsd,
  formatVes,
  getActiveUsdtBrlRate,
  getActiveVesRate,
} from '../services/currencyService';
import type { PaymentMethod, VehicleTypeId } from '../types';

export const BookingScreen: React.FC = () => {
  const {
    preselectedServiceId,
    clearPreselectedService,
    services,
    rates,
    customer,
    bookings,
    createBooking,
    updateBookingVehicle,
    advanceBookingStage,
    setBookingStage,
    cancelBooking,
    birthdayPromo,
    isCustomerBirthdayToday,
    roleConfig,
    dynamicCoupons,
    incrementCouponUse,
    setReceiptBookingId,
  } = useApp();

  const canEditVehicle = roleConfig.permissions.canManageQueue;

  const [view, setView] = useState<'nueva' | 'lista'>('nueva');
  const [vehicleType, setVehicleType] = useState<VehicleTypeId>('sedan');
  const [serviceId, setServiceId] = useState<string>(preselectedServiceId || services[0]?.id || '');
  const [addonIds, setAddonIds] = useState<string[]>([]);
  const [applyBirthdayDiscount, setApplyBirthdayDiscount] = useState(isCustomerBirthdayToday);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCouponCode, setAppliedCouponCode] = useState<string | null>(null);
  const [couponMsg, setCouponMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [editingBkId, setEditingBkId] = useState<string | null>(null);
  const [editBkPlate, setEditBkPlate] = useState('');
  const [editBkModel, setEditBkModel] = useState('');
  const [editBkType, setEditBkType] = useState<VehicleTypeId>('sedan');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [timeSlot, setTimeSlot] = useState('14:15');
  const [plate, setPlate] = useState(customer.savedPlates[0] || '');
  const [vehicleModel, setVehicleModel] = useState('Toyota Corolla');
  const [vehicleColor, setVehicleColor] = useState('Negro');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix_brl');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [justBookedId, setJustBookedId] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedServiceId) {
      setServiceId(preselectedServiceId);
      setView('nueva');
      clearPreselectedService();
    }
  }, [preselectedServiceId, clearPreselectedService]);

  const selectedVehicle = VEHICLE_TYPES.find((v) => v.id === vehicleType) || VEHICLE_TYPES[0];
  const selectedService = services.find((s) => s.id === serviceId) || services[0];

  const appliedCoupon = useMemo(() => {
    if (!appliedCouponCode) return null;
    const found = dynamicCoupons.find((c) => c.code === appliedCouponCode);
    if (!found || !found.active) return null;
    if (found.maxUses !== null && found.usedCount >= found.maxUses) return null;
    if (found.serviceScope === 'single' && selectedService && found.serviceId !== selectedService.id) {
      return null;
    }
    return found;
  }, [appliedCouponCode, dynamicCoupons, selectedService]);

  const handleApplyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    const found = dynamicCoupons.find((c) => c.code === code);
    const today = new Date().toISOString().slice(0, 10);

    if (!found) {
      setCouponMsg({ ok: false, text: `El cupón "${code}" no existe.` });
      setAppliedCouponCode(null);
      return;
    }
    if (!found.active) {
      setCouponMsg({ ok: false, text: `El cupón "${code}" está pausado o agotado.` });
      setAppliedCouponCode(null);
      return;
    }
    if (found.expiresAt && found.expiresAt < today) {
      setCouponMsg({ ok: false, text: `El cupón "${code}" venció el ${found.expiresAt}.` });
      setAppliedCouponCode(null);
      return;
    }
    if (found.maxUses !== null && found.usedCount >= found.maxUses) {
      setCouponMsg({ ok: false, text: `El cupón "${code}" alcanzó su límite (${found.maxUses} uso/s).` });
      setAppliedCouponCode(null);
      return;
    }
    if (found.serviceScope === 'single' && selectedService && found.serviceId !== selectedService.id) {
      setCouponMsg({
        ok: false,
        text: `Este cupón solo aplica para "${found.serviceName || 'otro servicio'}".`,
      });
      setAppliedCouponCode(null);
      return;
    }

    setAppliedCouponCode(found.code);
    setCouponMsg({
      ok: true,
      text: `Cupón ${found.code} aplicado (${found.discountType === 'percent' ? `${found.value}% OFF` : `-${formatBrl(found.value)}`}).`,
    });
  };

  const pricing = useMemo(() => {
    const baseBrl = (selectedService?.priceBrl || 0) * selectedVehicle.multiplier;
    const addonsBrl = addonIds.reduce((sum, id) => {
      const found = ADDONS_CATALOG.find((a) => a.id === id);
      return sum + (found?.priceBrl || 0);
    }, 0);
    const totalDuration =
      (selectedService?.durationMin || 0) +
      addonIds.reduce((sum, id) => sum + (ADDONS_CATALOG.find((a) => a.id === id)?.durationMin || 0), 0);
    const subtotalBrl = Number((baseBrl + addonsBrl).toFixed(2));
    const birthdayDiscountBrl =
      isCustomerBirthdayToday && applyBirthdayDiscount
        ? Number(((subtotalBrl * birthdayPromo.discountPercent) / 100).toFixed(2))
        : 0;
    const couponDiscountBrl = appliedCoupon
      ? appliedCoupon.discountType === 'percent'
        ? Number(((subtotalBrl * appliedCoupon.value) / 100).toFixed(2))
        : Math.min(subtotalBrl, appliedCoupon.value)
      : 0;
    const totalBrl = Number(Math.max(0, subtotalBrl - birthdayDiscountBrl - couponDiscountBrl).toFixed(2));
    return {
      ...convertFromBrl(totalBrl, rates),
      subtotalBrl,
      discountBrl: birthdayDiscountBrl,
      couponDiscountBrl,
      duration: totalDuration,
    };
  }, [
    selectedService,
    selectedVehicle,
    addonIds,
    rates,
    isCustomerBirthdayToday,
    applyBirthdayDiscount,
    birthdayPromo.discountPercent,
    appliedCoupon,
  ]);

  const toggleAddon = (id: string) => {
    setAddonIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedService) {
      setFormError('No hay servicios cargados todavía. Activa el Modo Demo en Admin.');
      return;
    }
    if (!plate.trim()) {
      setFormError('Ingresa la placa de tu vehículo para identificarlo.');
      return;
    }
    if (!vehicleModel.trim()) {
      setFormError('Ingresa la marca o modelo del vehículo.');
      return;
    }
    setFormError('');

    if (appliedCoupon) {
      incrementCouponUse(appliedCoupon.code);
    }

    const created = createBooking({
      serviceId: selectedService.id,
      serviceName: selectedService.name,
      vehicleType,
      plate: plate.trim().toUpperCase(),
      vehicleModel: vehicleModel.trim(),
      vehicleColor: vehicleColor.trim() || 'No especificado',
      date,
      timeSlot,
      addonIds,
      totalBrl: pricing.brl,
      totalUsd: pricing.usd,
      totalVes: pricing.ves,
      ratesSnapshot: {
        vesRateUsed: getActiveVesRate(rates),
        usdtToBrlUsed: getActiveUsdtBrlRate(rates),
        divisor: rates.divisor,
        venMode: rates.venMode,
      },
      paymentMethod,
      notes: [
        notes.trim(),
        appliedCoupon ? `Cupón: ${appliedCoupon.code}` : '',
        isCustomerBirthdayToday && applyBirthdayDiscount
          ? `Descuento Cumpleaños ${birthdayPromo.discountPercent}%`
          : '',
      ]
        .filter(Boolean)
        .join(' · ') || undefined,
    });

    setJustBookedId(created.id);
    setAddonIds([]);
    setNotes('');
    setAppliedCouponCode(null);
    setCouponInput('');
    setCouponMsg(null);
    setView('lista');
  };

  return (
    <div className="px-3.5 py-3.5 space-y-3.5">
      {/* Selector Nueva / Mis Reservas */}
      <div className="grid grid-cols-2 gap-1.5 bg-zinc-900/90 border border-zinc-800 rounded-xl p-1">
        <button
          onClick={() => setView('nueva')}
          className={`py-2 rounded-lg text-[12px] font-bold transition-all ${
            view === 'nueva' ? 'bg-red-600 text-white shadow' : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          Nueva Reserva
        </button>
        <button
          onClick={() => setView('lista')}
          className={`py-2 rounded-lg text-[12px] font-bold transition-all flex items-center justify-center gap-1.5 ${
            view === 'lista' ? 'bg-red-600 text-white shadow' : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          Mis Reservas
          <span
            className={`px-1.5 py-0.2 rounded-full text-[9.5px] ${
              view === 'lista' ? 'bg-black/30 text-white' : 'bg-zinc-800 text-zinc-300'
            }`}
          >
            {bookings.length}
          </span>
        </button>
      </div>

      {view === 'nueva' ? (
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* 1. Tipo de vehículo */}
          <section className="space-y-2">
            <h2 className="text-[11.5px] font-bold uppercase tracking-wider text-zinc-300">
              1. Tipo de vehículo
            </h2>
            <div className="grid grid-cols-3 gap-2">
              {VEHICLE_TYPES.map((vt) => {
                const active = vt.id === vehicleType;
                return (
                  <button
                    type="button"
                    key={vt.id}
                    onClick={() => setVehicleType(vt.id)}
                    className={`rounded-xl border p-2.5 text-left transition-all ${
                      active
                        ? 'bg-red-600/15 border-red-500 text-white'
                        : 'bg-[#121216] border-zinc-800 text-zinc-300 hover:border-zinc-700'
                    }`}
                  >
                    <div className="text-[12px] font-bold leading-tight">{vt.label}</div>
                    <div className={`text-[9.5px] mt-0.5 ${active ? 'text-red-300' : 'text-zinc-500'}`}>
                      ×{vt.multiplier.toFixed(2)}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Servicio */}
          <section className="space-y-2">
            <h2 className="text-[11.5px] font-bold uppercase tracking-wider text-zinc-300">
              2. Servicio principal
            </h2>
            <select
              value={serviceId}
              onChange={(e) => setServiceId(e.target.value)}
              className="w-full rounded-xl bg-[#121216] border border-zinc-800 px-3 py-2.5 text-[12.5px] font-semibold text-white focus:outline-none focus:border-red-500"
            >
              {services.length === 0 ? (
                <option value="">Sin servicios (activa Modo Demo en Admin)</option>
              ) : (
                services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} — {formatBrl(s.priceBrl * selectedVehicle.multiplier)} ({s.durationMin} min)
                  </option>
                ))
              )}
            </select>
          </section>

          {/* 3. Adicionales */}
          <section className="space-y-2">
            <h2 className="text-[11.5px] font-bold uppercase tracking-wider text-zinc-300">
              3. Extras opcionales
            </h2>
            <div className="grid grid-cols-2 gap-2">
              {ADDONS_CATALOG.map((addon) => {
                const selected = addonIds.includes(addon.id);
                return (
                  <button
                    type="button"
                    key={addon.id}
                    onClick={() => toggleAddon(addon.id)}
                    className={`rounded-xl border p-2.5 text-left transition-all flex items-start justify-between gap-1.5 ${
                      selected
                        ? 'bg-red-600/15 border-red-500 text-white'
                        : 'bg-[#121216] border-zinc-800 text-zinc-300'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold leading-tight truncate">{addon.name}</div>
                      <div className="text-[10px] text-red-400 font-semibold mt-0.5">
                        +{formatBrl(addon.priceBrl)}
                      </div>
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

          {/* 4. Fecha y hora */}
          <section className="space-y-2">
            <h2 className="text-[11.5px] font-bold uppercase tracking-wider text-zinc-300">
              4. Fecha y horario
            </h2>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl bg-[#121216] border border-zinc-800 px-3 py-2 text-[12.5px] text-white focus:outline-none focus:border-red-500"
            />
            <div className="grid grid-cols-4 gap-1.5">
              {TIME_SLOTS.map((slot) => {
                const active = slot === timeSlot;
                return (
                  <button
                    type="button"
                    key={slot}
                    onClick={() => setTimeSlot(slot)}
                    className={`py-2 rounded-lg text-[11px] font-bold border transition-all ${
                      active
                        ? 'bg-red-600 border-red-500 text-white'
                        : 'bg-[#121216] border-zinc-800 text-zinc-300 hover:border-zinc-700'
                    }`}
                  >
                    {slot}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 5. Datos del vehículo */}
          <section className="space-y-2">
            <h2 className="text-[11.5px] font-bold uppercase tracking-wider text-zinc-300">
              5. Tu vehículo
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={plate}
                onChange={(e) => setPlate(e.target.value.toUpperCase())}
                placeholder="Placa (ej. AB123CD)"
                className="rounded-xl bg-[#121216] border border-zinc-800 px-3 py-2 text-[12.5px] uppercase text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500"
              />
              <input
                type="text"
                value={vehicleColor}
                onChange={(e) => setVehicleColor(e.target.value)}
                placeholder="Color"
                className="rounded-xl bg-[#121216] border border-zinc-800 px-3 py-2 text-[12.5px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500"
              />
            </div>
            <input
              type="text"
              value={vehicleModel}
              onChange={(e) => setVehicleModel(e.target.value)}
              placeholder="Marca y modelo (ej. Toyota Corolla)"
              className="w-full rounded-xl bg-[#121216] border border-zinc-800 px-3 py-2 text-[12.5px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500"
            />
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Observaciones (opcional): ej. barro en alfombras, silla de bebé..."
              className="w-full rounded-xl bg-[#121216] border border-zinc-800 px-3 py-2 text-[12px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500 resize-none"
            />
          </section>

          {/* 6. Cupón promocional */}
          <section className="space-y-2">
            <h2 className="text-[11.5px] font-bold uppercase tracking-wider text-zinc-300 flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-red-400" />
              Cupón promocional (opcional)
            </h2>
            <div className="flex gap-2">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="Ej. EXTREME10"
                className="flex-1 rounded-xl bg-[#121216] border border-zinc-800 px-3 py-2 text-[12px] uppercase text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500"
              />
              <button
                type="button"
                onClick={handleApplyCoupon}
                className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-[11.5px] font-bold shrink-0"
              >
                Aplicar
              </button>
            </div>
            {couponMsg && (
              <p className={`text-[10.5px] font-medium ${couponMsg.ok ? 'text-emerald-400' : 'text-red-400'}`}>
                {couponMsg.text}
              </p>
            )}
          </section>

          {/* 7. Forma de pago */}
          <section className="space-y-2">
            <h2 className="text-[11.5px] font-bold uppercase tracking-wider text-zinc-300">
              6. Método de pago
            </h2>
            <div className="grid grid-cols-2 gap-1.5">
              {PAYMENT_METHODS.map((pm) => {
                const active = pm.id === paymentMethod;
                return (
                  <button
                    type="button"
                    key={pm.id}
                    onClick={() => setPaymentMethod(pm.id)}
                    className={`rounded-xl border px-2.5 py-2 text-left transition-all ${
                      active
                        ? 'bg-red-600/15 border-red-500 text-white'
                        : 'bg-[#121216] border-zinc-800 text-zinc-300'
                    }`}
                  >
                    <div className="text-[11px] font-bold">{pm.label}</div>
                    <div className="text-[9.5px] text-zinc-500 truncate">{pm.hint}</div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Resumen de totales en las 3 monedas */}
          <div className="rounded-2xl bg-gradient-to-br from-zinc-900 to-black border border-red-500/35 p-3.5 space-y-2.5">
            {isCustomerBirthdayToday && (
              <button
                type="button"
                onClick={() => setApplyBirthdayDiscount((v) => !v)}
                className={`w-full rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-left transition-all ${
                  applyBirthdayDiscount
                    ? 'bg-pink-950/40 border-pink-500/50 text-pink-100'
                    : 'bg-zinc-900/70 border-zinc-700 text-zinc-300'
                }`}
              >
                <span className="flex items-center gap-2 text-[11px] font-bold">
                  <Cake className="w-4 h-4 text-pink-300 shrink-0" />
                  Descuento Cumpleaños (-{birthdayPromo.discountPercent}%)
                </span>
                <span className="text-[10.5px] font-bold">
                  {applyBirthdayDiscount ? `-${formatBrl(pricing.discountBrl)}` : 'Aplicar'}
                </span>
              </button>
            )}
            {appliedCoupon && pricing.couponDiscountBrl > 0 && (
              <div className="flex items-center justify-between text-[11px] bg-emerald-950/35 border border-emerald-500/35 rounded-xl px-3 py-1.5 text-emerald-200">
                <span>Cupón <strong>{appliedCoupon.code}</strong></span>
                <span className="font-bold">-{formatBrl(pricing.couponDiscountBrl)}</span>
              </div>
            )}
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-red-400" />
                Tiempo estimado: {pricing.duration} min
              </span>
              <span>Total estimado</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-black/50 border border-zinc-800 p-2 text-center">
                <div className="text-[9.5px] text-zinc-500">Reais</div>
                <div className="font-display font-bold text-[13.5px] text-white mt-0.5">
                  {formatBrl(pricing.brl)}
                </div>
              </div>
              <div className="rounded-xl bg-black/50 border border-zinc-800 p-2 text-center">
                <div className="text-[9.5px] text-zinc-500">Dólares</div>
                <div className="font-display font-bold text-[13.5px] text-emerald-400 mt-0.5">
                  {formatUsd(pricing.usd)}
                </div>
              </div>
              <div className="rounded-xl bg-black/50 border border-zinc-800 p-2 text-center">
                <div className="text-[9.5px] text-zinc-500">Bolívares</div>
                <div className="font-display font-bold text-[13.5px] text-red-400 mt-0.5">
                  {formatVes(pricing.ves)}
                </div>
              </div>
            </div>

            {formError && (
              <p className="text-[11px] text-red-400 font-medium">{formError}</p>
            )}

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-500 active:scale-[0.99] transition-all text-white font-display font-bold text-[14px] tracking-wide uppercase flex items-center justify-center gap-2 shadow-lg shadow-red-900/40"
            >
              <CalendarClock className="w-4 h-4" />
              Confirmar Reserva
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-3">
          {justBookedId && (
            <div className="rounded-2xl bg-emerald-950/40 border border-emerald-500/40 p-3 text-[11.5px] text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              Reserva <strong>#{justBookedId}</strong> creada. Te avisaremos por Push cuando esté listo.
            </div>
          )}

          {bookings.length === 0 ? (
            <div className="rounded-2xl bg-[#121216] border border-zinc-800 p-6 text-center space-y-2">
              <p className="text-[13px] font-bold text-white">No tienes reservas aún</p>
              <p className="text-[11px] text-zinc-400">Agenda tu próximo lavado en segundos.</p>
              <button
                onClick={() => setView('nueva')}
                className="mt-2 px-4 py-2 rounded-xl bg-red-600 text-white text-[12px] font-bold"
              >
                Reservar ahora
              </button>
            </div>
          ) : (
            bookings.map((bk) => {
              const idx = STAGE_ORDER.indexOf(bk.stage);
              const isDone = bk.stage === 'entregado';
              const isReady = bk.stage === 'listo';

              return (
                <article
                  key={bk.id}
                  className={`rounded-2xl border p-3.5 space-y-2.5 ${
                    isReady
                      ? 'bg-emerald-950/20 border-emerald-500/45'
                      : 'bg-[#121216] border-zinc-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-red-400">
                        #{bk.id} · {bk.date} · {bk.timeSlot}
                      </div>
                      <h3 className="font-display font-bold text-[15px] text-white mt-0.5">
                        {bk.serviceName}
                      </h3>
                      <p className="text-[11px] text-zinc-400">
                        {bk.vehicleModel} ({bk.vehicleColor}) · Placa <strong className="text-zinc-200">{bk.plate}</strong>
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold shrink-0 ${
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

                  {/* Totales guardados con snapshot de tasa */}
                  <div className="flex flex-wrap items-center justify-between gap-1 text-[10.5px] bg-black/35 rounded-xl px-2.5 py-2 border border-zinc-800/80">
                    <span className="font-bold text-white">{formatBrl(bk.totalBrl)}</span>
                    <span className="text-emerald-400 font-semibold">{formatUsd(bk.totalUsd)}</span>
                    <span className="text-red-400 font-semibold">{formatVes(bk.totalVes)}</span>
                  </div>

                  <div className="flex items-center justify-end">
                    <button
                      onClick={() => setReceiptBookingId(bk.id)}
                      className="text-[10.5px] font-bold text-zinc-300 hover:text-white flex items-center gap-1 px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800"
                    >
                      <FileText className="w-3 h-3 text-red-400" />
                      Recibo digital / WhatsApp
                    </button>
                  </div>

                  {!isDone && (
                    <div className="flex items-center gap-1.5 pt-0.5">
                      {!isReady ? (
                        <button
                          onClick={() => setBookingStage(bk.id, 'listo')}
                          className="flex-1 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-[11px] font-bold flex items-center justify-center gap-1"
                        >
                          <Bell className="w-3.5 h-3.5" />
                          Notificar ¡Listo!
                        </button>
                      ) : (
                        <button
                          onClick={() => advanceBookingStage(bk.id)}
                          className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center justify-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Entregar + Sumar Sello
                        </button>
                      )}
                      {idx < STAGE_ORDER.length - 2 && (
                        <button
                          onClick={() => advanceBookingStage(bk.id)}
                          className="px-2.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[11px] font-semibold flex items-center gap-0.5"
                        >
                          Avanzar
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {canEditVehicle && (
                        <button
                          onClick={() => {
                            setEditingBkId(bk.id);
                            setEditBkPlate(bk.plate);
                            setEditBkModel(bk.vehicleModel);
                            setEditBkType(bk.vehicleType);
                          }}
                          aria-label="Editar vehículo o placa"
                          className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        onClick={() => cancelBooking(bk.id)}
                        aria-label="Cancelar reserva"
                        className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-500 hover:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {/* Modal para editar placa / tipo de vehículo de una reserva (queda en Bitácora) */}
      {editingBkId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateBookingVehicle(editingBkId, {
                plate: editBkPlate,
                vehicleModel: editBkModel,
                vehicleType: editBkType,
              });
              setEditingBkId(null);
            }}
            className="w-full max-w-[360px] rounded-2xl bg-[#131318] border border-zinc-800 p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-[15px] text-white">
                Editar Vehículo #{editingBkId}
              </h3>
              <button type="button" onClick={() => setEditingBkId(null)} className="text-zinc-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              value={editBkPlate}
              onChange={(e) => setEditBkPlate(e.target.value.toUpperCase())}
              className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3 py-2 text-[12.5px] uppercase text-white"
              placeholder="Placa"
            />
            <input
              value={editBkModel}
              onChange={(e) => setEditBkModel(e.target.value)}
              className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3 py-2 text-[12.5px] text-white"
              placeholder="Modelo"
            />
            <select
              value={editBkType}
              onChange={(e) => setEditBkType(e.target.value as VehicleTypeId)}
              className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3 py-2 text-[12.5px] text-white"
            >
              {VEHICLE_TYPES.map((vt) => (
                <option key={vt.id} value={vt.id}>
                  {vt.label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-red-600 text-white text-[12px] font-bold"
            >
              Guardar en bitácora
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
