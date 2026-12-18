import React from 'react';
import {
  ArrowRight,
  Bell,
  BellRing,
  Cake,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Clock,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { LoyaltyCard } from '../components/LoyaltyCard';
import { useApp } from '../context/AppContext';
import { STAGE_LABELS, STAGE_ORDER } from '../data/catalog';
import { formatBrl, formatUsd, formatVes } from '../services/currencyService';

export const HomeScreen: React.FC = () => {
  const {
    customer,
    bookings,
    setActiveScreen,
    advanceBookingStage,
    setBookingStage,
    pushPermission,
    enablePushNotifications,
    triggerPushAlert,
    birthdayPromo,
    isCustomerBirthdayToday,
  } = useApp();

  const activeCars = bookings.filter((b) => b.stage !== 'entregado');
  const inBayCount = activeCars.filter((b) => b.stage === 'en_lavado' || b.stage === 'secado_detalles').length;
  const waitingCount = activeCars.filter((b) => b.stage === 'en_espera').length;
  const approxWaitMin = waitingCount * 18 + (inBayCount >= 3 ? 15 : 0);

  const activeBooking = activeCars.find((b) => b.ownerName === customer.name) || activeCars[0] || null;
  const stageIdx = activeBooking ? STAGE_ORDER.indexOf(activeBooking.stage) : -1;

  return (
    <div className="px-3.5 py-3.5 space-y-4">
      {/* Hero Compacto de Marca */}
      <div className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-black led-red-glow">
        <img
          src="/images/logo-dark.jpeg"
          alt="Extreme Kart Pro Autolavado"
          className="w-full h-36 object-cover object-center opacity-95"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/45 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-3.5 flex items-end justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-red-400">
              Hola, {customer.name.split(' ')[0]}
            </p>
            <h1 className="font-display font-bold text-[18px] text-white leading-tight">
              Tu vehículo como nuevo
            </h1>
          </div>
          <button
            onClick={() => setActiveScreen('reservas')}
            className="shrink-0 px-3 py-2 rounded-xl bg-red-600 hover:bg-red-500 active:scale-95 transition-all text-white text-[11.5px] font-bold flex items-center gap-1 shadow-lg shadow-red-900/40"
          >
            Reservar
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Saludo de Feliz Cumpleaños al cliente */}
      {isCustomerBirthdayToday && (
        <button
          onClick={() => setActiveScreen('reservas')}
          className="w-full rounded-2xl bg-gradient-to-r from-pink-950/75 via-red-950/55 to-zinc-900 border border-pink-500/45 p-3.5 text-left flex items-center gap-3 shadow-lg shadow-pink-950/30"
        >
          <div className="h-10 w-10 rounded-xl bg-pink-500/25 border border-pink-400/40 flex items-center justify-center text-pink-200 shrink-0">
            <Cake className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[12.5px] font-display font-bold text-white">
              ¡Feliz Cumpleaños, {customer.name.split(' ')[0]}! 🎉
            </div>
            <p className="text-[10.5px] text-pink-200/90 leading-snug mt-0.5">
              Tienes <strong>{birthdayPromo.discountPercent}% OFF</strong> en tu servicio hoy. Toca para reservar.
            </p>
          </div>
          <ChevronRight className="w-4 h-4 text-pink-300 shrink-0" />
        </button>
      )}

      {/* Widget público de Cola de Espera en Vivo (sin barra de tasas) */}
      <button
        onClick={() => setActiveScreen('cola')}
        className="w-full rounded-2xl bg-[#121216] border border-zinc-800 hover:border-red-500/45 px-3.5 py-2.5 flex items-center justify-between gap-2 transition-colors text-left"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-red-600/15 border border-red-500/35 flex items-center justify-center text-red-400 shrink-0">
            <Clock className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse-soft" />
              <span className="text-[12px] font-bold text-white">Cola de espera en vivo</span>
            </div>
            <p className="text-[10.5px] text-zinc-400 truncate">
              {inBayCount} en bahía · {waitingCount} en espera · ~{approxWaitMin} min
            </p>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
      </button>

      {/* Banner de activación de Push */}
      {pushPermission !== 'granted' && pushPermission !== 'unsupported' && (
        <div className="rounded-2xl bg-gradient-to-r from-red-950/60 to-zinc-900 border border-red-500/35 p-3 flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-red-600/25 border border-red-500/40 flex items-center justify-center text-red-400 shrink-0">
            <BellRing className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-bold text-white leading-tight">Activa alertas Push</p>
            <p className="text-[10.5px] text-zinc-400 leading-snug mt-0.5">
              Te notificamos al instante cuando tu carro esté listo.
            </p>
          </div>
          <button
            onClick={() => void enablePushNotifications()}
            className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[11px] font-bold shrink-0"
          >
            Activar
          </button>
        </div>
      )}

      {/* Seguimiento en vivo del lavado activo */}
      {activeBooking ? (
        <section className="rounded-2xl bg-[#121216] border border-zinc-800 p-3.5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5">
                <span
                  className={`h-2 w-2 rounded-full ${
                    activeBooking.stage === 'listo' ? 'bg-emerald-400' : 'bg-red-500 animate-pulse-soft'
                  }`}
                />
                <span className="text-[10px] font-bold uppercase tracking-widest text-red-400">
                  Seguimiento · #{activeBooking.id}
                </span>
              </div>
              <h2 className="font-display font-bold text-[16px] text-white mt-0.5">
                {activeBooking.vehicleModel}{' '}
                <span className="text-zinc-400 font-sans text-[12px] font-semibold">
                  ({activeBooking.plate})
                </span>
              </h2>
              <p className="text-[11px] text-zinc-400">
                {activeBooking.serviceName} · Turno {activeBooking.timeSlot}
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold shrink-0 ${
                activeBooking.stage === 'listo'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-red-600/20 text-red-300 border border-red-500/35'
              }`}
            >
              {activeBooking.stage === 'listo' ? (
                <CheckCircle2 className="w-3 h-3" />
              ) : (
                <Clock className="w-3 h-3" />
              )}
              {STAGE_LABELS[activeBooking.stage].short}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {(['en_espera', 'en_lavado', 'secado_detalles', 'listo'] as const).map((st, idx) => {
              const done = idx <= stageIdx;
              return (
                <div key={st} className="space-y-1">
                  <div
                    className={`h-1.5 rounded-full transition-all ${
                      done
                        ? activeBooking.stage === 'listo'
                          ? 'bg-emerald-400'
                          : 'bg-red-500'
                        : 'bg-zinc-800'
                    }`}
                  />
                  <div
                    className={`text-[9px] font-semibold text-center truncate ${
                      done ? 'text-zinc-200' : 'text-zinc-600'
                    }`}
                  >
                    {STAGE_LABELS[st].short}
                  </div>
                </div>
              );
            })}
          </div>

          <p className="text-[11px] text-zinc-300 bg-zinc-900/80 border border-zinc-800/80 rounded-xl px-3 py-2">
            {STAGE_LABELS[activeBooking.stage].desc}
          </p>

          <div className="flex items-center justify-between text-[10.5px] text-zinc-400 pt-0.5">
            <span>
              Total: <strong className="text-zinc-100">{formatBrl(activeBooking.totalBrl)}</strong>
            </span>
            <span>
              {formatUsd(activeBooking.totalUsd)} · {formatVes(activeBooking.totalVes)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-0.5">
            {activeBooking.stage !== 'listo' ? (
              <button
                onClick={() => setBookingStage(activeBooking.id, 'listo')}
                className="py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-[11px] font-bold flex items-center justify-center gap-1.5"
              >
                <Bell className="w-3.5 h-3.5" />
                Probar: ¡Listo!
              </button>
            ) : (
              <button
                onClick={() => advanceBookingStage(activeBooking.id)}
                className="py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center justify-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Entregar + Sello
              </button>
            )}
            <button
              onClick={() => setActiveScreen('cola')}
              className="py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[11px] font-semibold flex items-center justify-center gap-1"
            >
              Ver cola
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      ) : (
        <section className="rounded-2xl bg-[#121216] border border-zinc-800 p-3.5 flex items-center justify-between gap-3">
          <div>
            <p className="text-[12.5px] font-bold text-white">Sin lavados en curso</p>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Reserva tu próximo turno y sigue cada etapa en vivo.
            </p>
          </div>
          <button
            onClick={() =>
              triggerPushAlert(
                '🚗 Prueba de alerta Push',
                'Así avisaremos cuando tu vehículo esté listo en Extreme Kart Pro.',
                'vehiculo_listo'
              )
            }
            className="px-2.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[10.5px] font-semibold shrink-0"
          >
            Probar Push
          </button>
        </section>
      )}

      {/* Accesos rápidos */}
      <div className="grid grid-cols-4 gap-2">
        {[
          { label: 'Servicios', icon: Sparkles, screen: 'servicios' as const },
          { label: 'Reservar', icon: CalendarClock, screen: 'reservas' as const },
          { label: 'Premios', icon: Trophy, screen: 'fidelidad' as const },
          { label: 'Tienda', icon: ShoppingBag, screen: 'tienda' as const },
        ].map(({ label, icon: Icon, screen }) => (
          <button
            key={screen}
            onClick={() => setActiveScreen(screen)}
            className="rounded-2xl bg-[#121216] border border-zinc-800 hover:border-red-500/40 py-3 px-1 flex flex-col items-center gap-1.5 transition-colors active:scale-95"
          >
            <div className="h-8 w-8 rounded-xl bg-red-600/15 border border-red-500/30 flex items-center justify-center text-red-400">
              <Icon className="w-4 h-4" />
            </div>
            <span className="text-[10.5px] font-semibold text-zinc-200">{label}</span>
          </button>
        ))}
      </div>

      {/* Tarjeta de Fidelidad destacada */}
      <LoyaltyCard
        stamps={customer.stamps}
        tier={customer.tier}
        compact
        onClick={() => setActiveScreen('fidelidad')}
      />

      {/* Sello de confianza */}
      <div className="rounded-2xl bg-zinc-900/60 border border-zinc-800/80 px-3.5 py-2.5 flex items-center gap-2.5">
        <ShieldCheck className="w-4 h-4 text-red-400 shrink-0" />
        <p className="text-[10.5px] text-zinc-400 leading-snug">
          Productos <strong className="text-zinc-200">pH neutro</strong> y microfibra profesional.
          Precios visibles en <strong className="text-zinc-200">R$, $ y Bs.</strong>
        </p>
      </div>
    </div>
  );
};
