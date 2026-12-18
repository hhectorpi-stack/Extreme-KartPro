import React, { useMemo, useState } from 'react';
import {
  Bell,
  Car,
  CheckCircle2,
  ChevronRight,
  Clock,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { STAGE_LABELS } from '../data/catalog';

function maskPlate(plate: string): string {
  if (plate.length <= 3) return plate;
  return `${plate.slice(0, 2)}***${plate.slice(-2)}`;
}

export const QueueScreen: React.FC = () => {
  const {
    bookings,
    roleConfig,
    setBookingStage,
    advanceBookingStage,
    assignBay,
    addWalkInBooking,
    setActiveScreen,
  } = useApp();

  const canManage = roleConfig.permissions.canManageQueue;

  const [showWalkIn, setShowWalkIn] = useState(false);
  const [ownerName, setOwnerName] = useState('');
  const [plate, setPlate] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [serviceName, setServiceName] = useState('Lavado Express');

  const active = useMemo(
    () => bookings.filter((b) => b.stage !== 'entregado'),
    [bookings]
  );
  const inBay = active.filter((b) => b.stage === 'en_lavado' || b.stage === 'secado_detalles');
  const waiting = active.filter((b) => b.stage === 'en_espera');
  const ready = active.filter((b) => b.stage === 'listo');

  const avgWaitMin = waiting.length * 18 + (inBay.length >= 3 ? 15 : 0);

  const bays = [1, 2, 3].map((bayNum) => {
    const car = inBay.find((b) => b.bay === bayNum);
    return { bayNum, car };
  });

  const handleWalkInSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!plate.trim() || !vehicleModel.trim()) return;
    addWalkInBooking({
      ownerName: ownerName.trim() || 'Cliente en sitio',
      plate: plate.trim().toUpperCase(),
      vehicleModel: vehicleModel.trim(),
      serviceName,
      priceBrl: serviceName === 'Lavado Completo Pro' ? 55 : serviceName === 'Extreme Wax Premium' ? 90 : 35,
      durationMin: serviceName === 'Lavado Completo Pro' ? 45 : serviceName === 'Extreme Wax Premium' ? 70 : 25,
    });
    setOwnerName('');
    setPlate('');
    setVehicleModel('');
    setShowWalkIn(false);
  };

  return (
    <div className="px-3.5 py-3.5 space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="font-display font-bold text-[20px] text-white leading-tight">
            Cola de Espera en Vivo
          </h1>
          <p className="text-[11px] text-zinc-400 mt-0.5">
            {canManage ? 'Control de bahías y turnos en tiempo real' : 'Estado actual de turnos antes de venir'}
          </p>
        </div>

        {canManage ? (
          <button
            onClick={() => setShowWalkIn((v) => !v)}
            className="px-2.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-[11px] font-bold flex items-center gap-1 shrink-0"
          >
            {showWalkIn ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {showWalkIn ? 'Cerrar' : 'Ingreso'}
          </button>
        ) : (
          <button
            onClick={() => setActiveScreen('reservas')}
            className="px-2.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-[11px] font-bold shrink-0"
          >
            Reservar
          </button>
        )}
      </div>

      {/* Formulario rápido de ingreso sin cita (solo staff) */}
      {canManage && showWalkIn && (
        <form
          onSubmit={handleWalkInSubmit}
          className="rounded-2xl bg-[#141419] border border-red-500/40 p-3.5 space-y-2.5"
        >
          <div className="text-[11.5px] font-bold text-white uppercase tracking-wider">
            Ingreso rápido a la cola (sin cita)
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={plate}
              onChange={(e) => setPlate(e.target.value.toUpperCase())}
              placeholder="Placa *"
              className="rounded-xl bg-black/60 border border-zinc-700 px-3 py-2 text-[12px] text-white uppercase"
            />
            <input
              type="text"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="Cliente"
              className="rounded-xl bg-black/60 border border-zinc-700 px-3 py-2 text-[12px] text-white"
            />
          </div>
          <input
            type="text"
            value={vehicleModel}
            onChange={(e) => setVehicleModel(e.target.value)}
            placeholder="Vehículo (ej. Toyota Corolla Negro) *"
            className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3 py-2 text-[12px] text-white"
          />
          <select
            value={serviceName}
            onChange={(e) => setServiceName(e.target.value)}
            className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3 py-2 text-[12px] text-white"
          >
            <option value="Lavado Express">Lavado Express (25 min)</option>
            <option value="Lavado Completo Pro">Lavado Completo Pro (45 min)</option>
            <option value="Extreme Wax Premium">Extreme Wax Premium (70 min)</option>
          </select>
          <button
            type="submit"
            className="w-full py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-[12px] font-bold"
          >
            Añadir a la cola
          </button>
        </form>
      )}

      {/* Resumen KPI de la cola */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-2xl bg-[#121216] border border-zinc-800 p-3 text-center">
          <div className="text-[9.5px] uppercase tracking-wider text-zinc-500 font-bold">En bahía</div>
          <div className="font-display font-bold text-[22px] text-red-400 leading-none mt-1">
            {inBay.length}
          </div>
          <div className="text-[9.5px] text-zinc-500 mt-1">de 3 bahías</div>
        </div>
        <div className="rounded-2xl bg-[#121216] border border-zinc-800 p-3 text-center">
          <div className="text-[9.5px] uppercase tracking-wider text-zinc-500 font-bold">En espera</div>
          <div className="font-display font-bold text-[22px] text-white leading-none mt-1">
            {waiting.length}
          </div>
          <div className="text-[9.5px] text-zinc-500 mt-1">vehículos</div>
        </div>
        <div className="rounded-2xl bg-[#121216] border border-zinc-800 p-3 text-center">
          <div className="text-[9.5px] uppercase tracking-wider text-zinc-500 font-bold">Espera aprox.</div>
          <div className="font-display font-bold text-[22px] text-emerald-400 leading-none mt-1">
            {avgWaitMin}m
          </div>
          <div className="text-[9.5px] text-zinc-500 mt-1">estimada</div>
        </div>
      </div>

      {/* Estado de las 3 bahías */}
      <section className="space-y-2">
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-red-400" />
          <h2 className="font-display font-bold text-[14.5px] text-white">Bahías de Lavado</h2>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {bays.map(({ bayNum, car }) => (
            <div
              key={bayNum}
              className={`rounded-2xl border p-2.5 ${
                car
                  ? 'bg-red-950/25 border-red-500/40'
                  : 'bg-[#121216] border-dashed border-zinc-700/80'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                  Bahía {bayNum}
                </span>
                <span
                  className={`h-2 w-2 rounded-full ${
                    car ? 'bg-red-500 animate-pulse-soft' : 'bg-emerald-400'
                  }`}
                />
              </div>
              {car ? (
                <div className="mt-1.5">
                  <div className="text-[11px] font-bold text-white truncate">
                    {canManage ? car.plate : maskPlate(car.plate)}
                  </div>
                  <div className="text-[9.5px] text-zinc-400 truncate">{STAGE_LABELS[car.stage].short}</div>
                </div>
              ) : (
                <div className="mt-1.5 text-[11px] font-semibold text-emerald-400">Libre</div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Listos para retirar */}
      {ready.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
            Listos para retirar ({ready.length})
          </h2>
          {ready.map((bk) => (
            <div
              key={bk.id}
              className="rounded-2xl bg-emerald-950/25 border border-emerald-500/45 p-3 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="text-[12.5px] font-bold text-white truncate">
                  {bk.vehicleModel} · {canManage ? bk.plate : maskPlate(bk.plate)}
                </div>
                <div className="text-[10.5px] text-emerald-300">
                  {bk.serviceName} · ¡Listo!
                </div>
              </div>
              {canManage && (
                <button
                  onClick={() => advanceBookingStage(bk.id)}
                  className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[10.5px] font-bold flex items-center gap-1 shrink-0"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Entregar
                </button>
              )}
            </div>
          ))}
        </section>
      )}

      {/* Turnos activos en orden */}
      <section className="space-y-2">
        <div className="flex items-center gap-1.5">
          <Clock className="w-4 h-4 text-zinc-400" />
          <h2 className="font-display font-bold text-[14.5px] text-white">Orden de Turnos</h2>
        </div>

        <div className="space-y-2">
          {[...inBay, ...waiting].map((bk, idx) => {
            const isWaiting = bk.stage === 'en_espera';
            return (
              <article
                key={bk.id}
                className={`rounded-2xl border p-3 space-y-2 ${
                  isWaiting
                    ? 'bg-[#121216] border-zinc-800'
                    : 'bg-[#15151b] border-red-500/35'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div
                      className={`h-8 w-8 rounded-xl font-display font-bold text-[13px] flex items-center justify-center shrink-0 ${
                        isWaiting
                          ? 'bg-zinc-900 border border-zinc-700 text-zinc-200'
                          : 'bg-red-600 text-white'
                      }`}
                    >
                      #{idx + 1}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-bold text-white truncate">
                        {bk.vehicleModel}{' '}
                        <span className="text-zinc-400 font-medium text-[11px]">
                          ({canManage ? bk.plate : maskPlate(bk.plate)})
                        </span>
                      </div>
                      <div className="text-[10.5px] text-zinc-400 truncate">
                        {bk.serviceName}
                        {canManage && bk.ownerName ? ` · ${bk.ownerName}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-700 text-[9.5px] font-bold text-zinc-200">
                      <Car className="w-2.5 h-2.5 text-red-400" />
                      {STAGE_LABELS[bk.stage].short}
                    </span>
                    <div className="text-[9.5px] text-zinc-500 mt-1">
                      {bk.bay ? `Bahía ${bk.bay}` : `~${bk.estimatedMin || 25} min`}
                    </div>
                  </div>
                </div>

                {canManage && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-zinc-800/80">
                    <button
                      onClick={() => setBookingStage(bk.id, 'listo')}
                      className="flex-1 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[10.5px] font-bold flex items-center justify-center gap-1"
                    >
                      <Bell className="w-3 h-3" />
                      ¡Listo! (Push)
                    </button>
                    <button
                      onClick={() => advanceBookingStage(bk.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[10.5px] font-semibold flex items-center gap-0.5"
                    >
                      Avanzar
                      <ChevronRight className="w-3 h-3" />
                    </button>
                    {!bk.bay && (
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          const num = Number(e.target.value);
                          if (num) assignBay(bk.id, num);
                        }}
                        className="rounded-lg bg-zinc-900 border border-zinc-700 px-1.5 py-1.5 text-[10px] text-zinc-200"
                      >
                        <option value="" disabled>
                          Bahía
                        </option>
                        <option value="1">B1</option>
                        <option value="2">B2</option>
                        <option value="3">B3</option>
                      </select>
                    )}
                  </div>
                )}
              </article>
            );
          })}

          {inBay.length === 0 && waiting.length === 0 && (
            <div className="rounded-2xl bg-[#121216] border border-zinc-800 p-6 text-center text-[12px] text-zinc-400">
              ¡Todas las bahías están libres en este momento!
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
