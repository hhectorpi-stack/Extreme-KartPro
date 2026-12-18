import React, { useMemo, useState } from 'react';
import { BadgeCheck, Bell, Car, CheckCircle2, ChevronRight, Clock, Gift, Plus, Sparkles, X } from 'lucide-react';
import { BTN_PRIMARY, INPUT, LABEL, SELECT } from '../components/styles';
import { FlashMessage, PaymentBadge } from '../components/ui';
import { useApp } from '../context/app-context';
import { normalizePlate } from '../context/createActions';
import { STAGE_LABELS, STAGE_ORDER, VEHICLE_TYPES, vehicleMultiplier } from '../data/catalog';
import { useFlash } from '../hooks/useFlash';
import { canUseFreeWash } from '../lib/loyalty';
import { BAYS, BAY_COUNT, compareQueueOrder, estimateWaitMin, freeBays, isInBay, isInQueue, vehiclesAheadText } from '../lib/queue';
import { formatBrl } from '../services/currencyService';
import { findClientByPlate } from '../state/selectors';
import type { Booking, VehicleTypeId } from '../types';


const NEXT_LABEL: Partial<Record<Booking['stage'], string>> = {
  en_espera: 'Pasar a lavado',
  en_lavado: 'Secado y detalles',
  secado_detalles: '¡Listo! (avisar)',
  listo: 'Entregar',
};

/** Ingreso sin cita: usa el menú real de servicios y el tipo de vehículo para el precio. */
const WalkInForm: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const { data, addWalkIn } = useApp();
  const [plate, setPlate] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleTypeId>('sedan');
  const [serviceId, setServiceId] = useState(data.services[0]?.id ?? '');
  const [useFreeWash, setUseFreeWash] = useState(false);
  const { flash, report } = useFlash();

  const match = findClientByPlate(data.clients, normalizePlate(plate));
  const service = data.services.find((s) => s.id === serviceId);
  const freeWashOk = canUseFreeWash(match, service);
  const price = service ? service.priceBrl * vehicleMultiplier(vehicleType) : 0;

  const onPlate = (value: string) => {
    setPlate(value.toUpperCase());
    const c = findClientByPlate(data.clients, normalizePlate(value));
    if (c) {
      if (!vehicleModel) setVehicleModel(c.vehicleModel);
      if (c.vehicleType) setVehicleType(c.vehicleType);
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const res = addWalkIn({
          clientId: match?.id ?? null,
          ownerName,
          plate,
          vehicleModel,
          vehicleType,
          serviceId,
          addonIds: [],
          useFreeWash: useFreeWash && freeWashOk,
        });
        if (report(res)) onDone();
      }}
      className="rounded-2xl bg-[#141419] border border-red-500/40 p-3.5 space-y-2.5"
    >
      <div className="text-[12px] font-bold text-white uppercase tracking-wider">Ingreso sin cita</div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor="wi-plate" className={LABEL}>Placa *</label>
          <input id="wi-plate" value={plate} onChange={(e) => onPlate(e.target.value)} className={`${INPUT} uppercase`} autoComplete="off" />
        </div>
        <div>
          <label htmlFor="wi-owner" className={LABEL}>Cliente *</label>
          <input
            id="wi-owner"
            value={match ? match.name : ownerName}
            disabled={!!match}
            onChange={(e) => setOwnerName(e.target.value)}
            className={INPUT}
          />
        </div>
      </div>
      {match && (
        <p className="text-[11.5px] text-emerald-300">
          Cliente registrado: {match.name} ({match.id}) · {match.stamps}/10 sellos
        </p>
      )}
      <div>
        <label htmlFor="wi-model" className={LABEL}>Vehículo *</label>
        <input id="wi-model" value={vehicleModel} onChange={(e) => setVehicleModel(e.target.value)} placeholder="Toyota Corolla Negro" className={INPUT} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor="wi-type" className={LABEL}>Tipo</label>
          <select id="wi-type" value={vehicleType} onChange={(e) => setVehicleType(e.target.value as VehicleTypeId)} className={SELECT}>
            {VEHICLE_TYPES.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="wi-service" className={LABEL}>Servicio</label>
          <select
            id="wi-service"
            value={serviceId}
            onChange={(e) => {
              setServiceId(e.target.value);
              setUseFreeWash(false);
            }}
            className={SELECT}
          >
            {data.services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      {freeWashOk && (
        <label className="flex items-center gap-2 text-[12px] text-amber-200">
          <input type="checkbox" checked={useFreeWash} onChange={(e) => setUseFreeWash(e.target.checked)} className="accent-amber-400" />
          <Gift className="w-4 h-4" /> Usar lavado gratis ({match?.freeWashesAvailable} disponible/s)
        </label>
      )}
      <div className="flex items-center justify-between text-[12px] text-zinc-400">
        <span>
          {service ? `${service.durationMin} min` : ''} · precio base {formatBrl(price)}
        </span>
        <span className="text-zinc-500">Cumpleaños se aplica solo</span>
      </div>
      <FlashMessage flash={flash} />
      <button type="submit" className={`${BTN_PRIMARY} w-full py-2.5 text-[13px]`}>
        Añadir a la cola
      </button>
    </form>
  );
};

/** Un vehículo de la cola, con sus controles (solo personal). */
const QueueItem: React.FC<{ booking: Booking; position: number; manage: boolean }> = ({ booking: bk, position, manage }) => {
  const { data, advanceStage, markReady, assignBay, can, setPaymentBookingId } = useApp();
  const { flash, report } = useFlash();
  const waiting = bk.stage === 'en_espera';
  const available = freeBays(data.bookings, bk.id);
  const nextStage = STAGE_ORDER[STAGE_ORDER.indexOf(bk.stage) + 1];
  const blocked = waiting && available.length === 0;

  return (
    <article
      className={`rounded-2xl border p-3 space-y-2 ${waiting ? 'bg-[#121216] border-zinc-800' : 'bg-[#15151b] border-red-500/35'}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0">
          <div
            className={`h-8 w-8 rounded-xl font-display font-bold text-[13px] flex items-center justify-center shrink-0 ${
              waiting ? 'bg-zinc-900 border border-zinc-700 text-zinc-200' : 'bg-red-600 text-white'
            }`}
          >
            {position}
          </div>
          <div className="min-w-0">
            <div className="text-[13px] font-bold text-white truncate">
              {bk.vehicleModel} <span className="text-zinc-400 font-medium text-[12px] font-mono">({bk.plate})</span>
            </div>
            <div className="text-[11.5px] text-zinc-400 truncate">
              {bk.serviceName} · {bk.ownerName} · {bk.isWalkIn ? `llegó ${bk.timeSlot}` : `turno ${bk.timeSlot}`}
            </div>
          </div>
        </div>
        <div className="text-right shrink-0">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-700 text-[10.5px] font-bold text-zinc-200">
            <Car className="w-3 h-3 text-red-400" />
            {STAGE_LABELS[bk.stage].short}
          </span>
          <div className="text-[11px] text-zinc-500 mt-1">{bk.bay && !waiting ? `Bahía ${bk.bay}` : `~${bk.estimatedMin || 25} min`}</div>
        </div>
      </div>

      {manage && (
        <div className="space-y-1.5 pt-1.5 border-t border-zinc-800/80">
          <div className="flex flex-wrap items-center gap-1.5">
            {waiting && available.length > 0 && (
              <>
                <label htmlFor={`bay-${bk.id}`} className="sr-only">Bahía</label>
                <select
                  id={`bay-${bk.id}`}
                  value={bk.bay && available.includes(bk.bay) ? bk.bay : available[0]}
                  onChange={(e) => report(assignBay(bk.id, Number(e.target.value)))}
                  className="rounded-lg bg-zinc-900 border border-zinc-700 px-2 py-1.5 text-[12px] text-zinc-200"
                >
                  {available.map((n) => (
                    <option key={n} value={n}>
                      Bahía {n}
                    </option>
                  ))}
                </select>
              </>
            )}
            {nextStage && (
              <button
                onClick={() => report(advanceStage(bk.id))}
                disabled={blocked}
                className="flex-1 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-zinc-100 text-[12px] font-semibold flex items-center justify-center gap-1"
              >
                {NEXT_LABEL[bk.stage]}
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
            {isInBay(bk) && bk.stage === 'en_lavado' && (
              <button
                onClick={() => report(markReady(bk.id))}
                className="py-1.5 px-2.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[12px] font-bold flex items-center gap-1"
              >
                <Bell className="w-3.5 h-3.5" />
                ¡Listo!
              </button>
            )}
          </div>
          {blocked && <p className="text-[11.5px] text-amber-300">Las {BAY_COUNT} bahías están ocupadas.</p>}
          <div className="flex items-center gap-1.5">
            <PaymentBadge paid={!!bk.payment} />
            <span className="text-[11.5px] text-zinc-400">{formatBrl(bk.totalBrl)}</span>
            {can('canConfirmPayments') && !bk.payment && (
              <button
                onClick={() => setPaymentBookingId(bk.id)}
                className="ml-auto px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11.5px] font-bold flex items-center gap-1"
              >
                <BadgeCheck className="w-3.5 h-3.5" />
                Confirmar pago
              </button>
            )}
          </div>
          <FlashMessage flash={flash} />
        </div>
      )}
    </article>
  );
};

export const QueueScreen: React.FC = () => {
  const { data, today, can, me, navigate, advanceStage, setPaymentBookingId } = useApp();
  const manage = can('canManageQueue');
  const [showWalkIn, setShowWalkIn] = useState(false);
  const { flash, report } = useFlash();

  const queue = useMemo(() => data.bookings.filter((b) => isInQueue(b, today)).sort(compareQueueOrder), [data.bookings, today]);
  const inBay = queue.filter(isInBay);
  const waiting = queue.filter((b) => b.stage === 'en_espera');
  const ready = queue.filter((b) => b.stage === 'listo');
  const waitMin = estimateWaitMin(queue);
  const ordered = [...inBay, ...waiting];
  // El cliente solo ve lo suyo; de los demás, cuántos tiene delante.
  const readyShown = manage ? ready : ready.filter((b) => !!me && b.clientId === me.id);
  const myTurn = !manage && me ? ordered.find((b) => b.clientId === me.id) ?? null : null;
  const aheadOfMe = myTurn ? waiting.findIndex((b) => b.id === myTurn.id) : waiting.length;

  return (
    <div className="px-3.5 py-3.5 space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="font-display font-bold text-[20px] text-white leading-tight">Cola de espera en vivo</h1>
          <p className="text-[12px] text-zinc-400 mt-0.5">{manage ? 'Bahías y turnos de hoy' : 'Cómo está el local antes de venir'}</p>
        </div>
        {manage ? (
          <button
            onClick={() => setShowWalkIn((v) => !v)}
            aria-expanded={showWalkIn}
            className="px-2.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-[12px] font-bold flex items-center gap-1 shrink-0"
          >
            {showWalkIn ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {showWalkIn ? 'Cerrar' : 'Ingreso'}
          </button>
        ) : (
          <button onClick={() => navigate('reservas')} className="px-2.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-[12px] font-bold shrink-0">
            Reservar
          </button>
        )}
      </div>

      {manage && showWalkIn && <WalkInForm onDone={() => setShowWalkIn(false)} />}

      <div className="grid grid-cols-3 gap-2">
        {[
          { label: 'En bahía', value: inBay.length, sub: `de ${BAY_COUNT} bahías`, cls: 'text-red-400' },
          { label: 'En espera', value: waiting.length, sub: 'vehículos', cls: 'text-white' },
          { label: 'Espera aprox.', value: `${waitMin}m`, sub: 'para quien llega', cls: 'text-emerald-400' },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl bg-[#121216] border border-zinc-800 p-3 text-center">
            <div className="text-[10.5px] uppercase tracking-wider text-zinc-500 font-bold">{k.label}</div>
            <div className={`font-display font-bold text-[22px] leading-none mt-1 ${k.cls}`}>{k.value}</div>
            <div className="text-[10.5px] text-zinc-500 mt-1">{k.sub}</div>
          </div>
        ))}
      </div>

      <section className="space-y-2" data-tour="bays">
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-red-400" />
          <h2 className="font-display font-bold text-[15px] text-white">Bahías de lavado</h2>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {BAYS.map((bayNum) => {
            const car = inBay.find((b) => b.bay === bayNum);
            const mine = !!car && !!me && car.clientId === me.id;
            return (
              <div
                key={bayNum}
                className={`rounded-2xl border p-2.5 ${car ? 'bg-red-950/25 border-red-500/40' : 'bg-[#121216] border-dashed border-zinc-700/80'}`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Bahía {bayNum}</span>
                  <span className={`h-2 w-2 rounded-full ${car ? 'bg-red-500 animate-pulse-soft' : 'bg-emerald-400'}`} />
                </div>
                {car ? (
                  <div className="mt-1.5">
                    <div className={`text-[12px] font-bold text-white truncate ${manage ? 'font-mono' : ''}`}>
                      {manage ? car.plate : mine ? 'Tu vehículo' : 'Ocupada'}
                    </div>
                    {/* A los clientes no se les muestra qué le hacen al vehículo de otro. */}
                    {(manage || mine) && <div className="text-[11px] text-zinc-400 truncate">{STAGE_LABELS[car.stage].short}</div>}
                  </div>
                ) : (
                  <div className="mt-1.5 text-[12px] font-semibold text-emerald-400">Libre</div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {readyShown.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-[12px] font-bold uppercase tracking-wider text-emerald-400">
            {manage ? `Listos para retirar (${ready.length})` : 'Tu vehículo está listo'}
          </h2>
          {readyShown.map((bk) => {
            const mine = !!me && bk.clientId === me.id;
            return (
              <div key={bk.id} className="rounded-2xl bg-emerald-950/25 border border-emerald-500/45 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-white truncate">
                      {mine && !manage ? 'Tu vehículo · ' : ''}
                      {bk.vehicleModel} · <span className="font-mono">{bk.plate}</span>
                    </div>
                    <div className="text-[11.5px] text-emerald-300">
                      {bk.serviceName}
                      {manage ? ` · ${bk.ownerName}` : ''} · {manage ? '¡Listo!' : 'Pasa a retirarlo'}
                    </div>
                  </div>
                  {manage && (
                    <button
                      onClick={() => report(advanceStage(bk.id))}
                      className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[12px] font-bold flex items-center gap-1 shrink-0"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Entregar
                    </button>
                  )}
                </div>
                {manage && (
                  <div className="flex items-center gap-1.5">
                    <PaymentBadge paid={!!bk.payment} />
                    <span className="text-[11.5px] text-zinc-400">{formatBrl(bk.totalBrl)}</span>
                    {can('canConfirmPayments') && !bk.payment && (
                      <button
                        onClick={() => setPaymentBookingId(bk.id)}
                        className="ml-auto px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11.5px] font-bold flex items-center gap-1"
                      >
                        <BadgeCheck className="w-3.5 h-3.5" />
                        Confirmar pago
                      </button>
                    )}
                    {!can('canConfirmPayments') && !bk.payment && (
                      <span className="ml-auto text-[11px] text-amber-300">El admin confirma el pago</span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          <FlashMessage flash={flash} />
        </section>
      )}

      {manage ? (
        <section className="space-y-2" data-tour="queue-order">
          <div className="flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-zinc-400" />
            <h2 className="font-display font-bold text-[15px] text-white">Orden de turnos</h2>
          </div>
          <div className="space-y-2">
            {ordered.map((bk, idx) => (
              <QueueItem key={bk.id} booking={bk} position={idx + 1} manage={manage} />
            ))}
            {ordered.length === 0 && (
              <div className="rounded-2xl bg-[#121216] border border-zinc-800 p-6 text-center text-[13px] text-zinc-400">
                ¡No hay vehículos esperando ahora mismo!
              </div>
            )}
          </div>
        </section>
      ) : (
        <section className="space-y-2" data-tour="queue-order" aria-live="polite">
          <div className="flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-zinc-400" />
            <h2 className="font-display font-bold text-[15px] text-white">{myTurn ? 'Tu turno' : 'Si llegas ahora'}</h2>
          </div>
          <div className={`rounded-2xl border p-4 ${myTurn ? 'bg-red-950/30 border-red-500/55' : 'bg-[#121216] border-zinc-800'}`}>
            {myTurn && (
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div className="min-w-0">
                  <div className="text-[13px] font-bold text-white truncate">
                    {myTurn.vehicleModel} <span className="text-zinc-400 font-mono text-[12px]">({myTurn.plate})</span>
                  </div>
                  <div className="text-[11.5px] text-zinc-400 truncate">{myTurn.serviceName}</div>
                </div>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-700 text-[10.5px] font-bold text-zinc-200 shrink-0">
                  <Car className="w-3 h-3 text-red-400" />
                  {STAGE_LABELS[myTurn.stage].short}
                </span>
              </div>
            )}
            <p className="font-display font-bold text-[20px] leading-tight text-white">
              {myTurn && isInBay(myTurn) ? `Tu vehículo está en la bahía ${myTurn.bay ?? ''}`.trim() : vehiclesAheadText(aheadOfMe)}
            </p>
            <p className="text-[12px] text-zinc-400 mt-1">
              {myTurn && isInBay(myTurn)
                ? 'Te avisamos apenas esté listo.'
                : `Espera aproximada: ~${myTurn ? Math.max(5, waitMin) : waitMin} min`}
            </p>
          </div>
        </section>
      )}
    </div>
  );
};
