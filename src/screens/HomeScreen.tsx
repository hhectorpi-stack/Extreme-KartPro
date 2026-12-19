import React, { useMemo } from 'react';
import { ArrowRight, CheckCircle2, ChevronRight, Clock, ShieldCheck } from 'lucide-react';
import { MemberCard } from '../components/card/MemberCard';
import {
  IconBag,
  IconCake,
  IconCalendar,
  IconCoins,
  IconDrop,
  IconGift,
  IconPanel,
  IconPresentation,
  IconQueue,
} from '../components/icons/PremiumIcons';
import { PaymentBadge } from '../components/ui';
import { useApp } from '../context/app-context';
import { REWARDS_CATALOG, STAGE_LABELS, STAGE_ORDER } from '../data/catalog';
import { formatDateShort } from '../lib/dates';
import { compareQueueOrder, estimateWaitMin, isInBay, isInQueue } from '../lib/queue';
import { formatBrl } from '../services/currencyService';
import { birthdayDiscountAvailable } from '../state/reducers/bookings';
import { firstName } from '../state/helpers';
import { assetUrl } from '../lib/assetUrl';

const TRACK_STAGES = ['en_espera', 'en_lavado', 'secado_detalles', 'listo'] as const;

/** Puntos para canjear y cuánto falta para el siguiente premio. */
const PointsCard: React.FC<{ points: number; onOpen: () => void }> = ({ points, onOpen }) => {
  const costs = REWARDS_CATALOG.map((r) => r.pointsCost).sort((a, b) => a - b);
  const affordable = costs.filter((c) => c <= points).length;
  const next = REWARDS_CATALOG.filter((r) => r.pointsCost > points).sort((a, b) => a.pointsCost - b.pointsCost)[0];
  const prevCost = [...costs].reverse().find((c) => c <= points) ?? 0;
  const progress = next ? Math.round(((points - prevCost) / Math.max(1, next.pointsCost - prevCost)) * 100) : 100;
  return (
    <button
      onClick={onOpen}
      data-tour="points-card"
      className="w-full rounded-2xl bg-gradient-to-r from-amber-500/15 via-zinc-900/70 to-zinc-900/70 border border-amber-500/35 px-3.5 py-3 flex items-center gap-3 text-left active:scale-[0.99] transition-transform"
    >
      <span className="h-10 w-10 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-300 flex items-center justify-center shrink-0">
        <IconCoins className="w-5 h-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-1.5">
          <span className="font-display font-bold text-[18px] text-white leading-none">{points.toLocaleString('es')}</span>
          <span className="text-[11.5px] font-semibold text-amber-200">puntos canjeables</span>
        </span>
        <span className="block text-[11px] text-zinc-400 mt-1 truncate">
          {affordable > 0
            ? `Ya puedes canjear ${affordable} premio${affordable === 1 ? '' : 's'}`
            : next
              ? `Te faltan ${next.pointsCost - points} para ${next.title}`
              : 'Canjea tus puntos en Premios'}
        </span>
        <span className="block h-1 rounded-full bg-zinc-800 mt-1.5 overflow-hidden" aria-hidden>
          <span className="block h-full rounded-full bg-amber-400" style={{ width: `${Math.min(100, Math.max(4, progress))}%` }} />
        </span>
      </span>
      <span className="px-2.5 py-1.5 rounded-lg bg-amber-500 text-black text-[11.5px] font-bold shrink-0">Canjear</span>
    </button>
  );
};

export const HomeScreen: React.FC = () => {
  const { data, me, session, isStaff, roleConfig, screens, today, navigate, setLoginOpen, setReceiptBookingId, presentation, startPresentation } =
    useApp();
  const rewardsOn = screens.has('fidelidad');

  const queue = useMemo(() => data.bookings.filter((b) => isInQueue(b, today)).sort(compareQueueOrder), [data.bookings, today]);
  const inBayCount = queue.filter(isInBay).length;
  const waitingCount = queue.filter((b) => b.stage === 'en_espera').length;
  const waitMin = estimateWaitMin(queue);

  // Solo las reservas propias: hoy en curso primero, si no la próxima.
  const myBooking = useMemo(() => {
    if (!me) return null;
    const mine = data.bookings.filter((b) => b.clientId === me.id && b.stage !== 'entregado').sort(compareQueueOrder);
    return mine.find((b) => b.date <= today) ?? mine[0] ?? null;
  }, [data.bookings, me, today]);
  const isToday = !!myBooking && myBooking.date <= today;
  const stageIdx = myBooking ? STAGE_ORDER.indexOf(myBooking.stage) : -1;

  const birthday = !!me && birthdayDiscountAvailable(data, me, today);

  return (
    <div className="px-3.5 py-3.5 space-y-4">
      {me ? (
        <>
          <div className="flex items-end justify-between gap-2 px-0.5">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-red-400">Hola, {firstName(me.name)}</p>
              <h1 className="font-display font-bold text-[19px] text-white leading-tight">Tu tarjeta Extreme</h1>
            </div>
            <button
              onClick={() => navigate('reservas')}
              className="shrink-0 px-3 py-2 rounded-xl bg-red-600 hover:bg-red-500 active:scale-95 transition-all text-white text-[12px] font-bold flex items-center gap-1 shadow-lg shadow-red-900/40"
            >
              Reservar
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div data-tour="member-card">
            <MemberCard client={me} ephemeral={presentation} onClick={rewardsOn ? () => navigate('fidelidad') : undefined} />
          </div>

          {/* Puntos canjeables: solo con Premios encendido (hoy apagado desde el Panel). */}
          {rewardsOn && <PointsCard points={me.points} onOpen={() => navigate('fidelidad')} />}
        </>
      ) : isStaff ? (
        <section className="relative overflow-hidden rounded-2xl border border-red-500/30 carbon-surface led-red-glow p-4" data-tour="staff-hero">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-red-400">Hola, {firstName(session.name)}</p>
          <h1 className="font-display font-bold text-[19px] text-white leading-tight mt-0.5">Bienvenido a Extreme Kart Pro</h1>
          <p className="text-[12px] text-zinc-400 mt-1">Tus herramientas de {roleConfig.label.toLowerCase()} están en el Panel.</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              onClick={() => navigate('dashboard')}
              className="py-2.5 rounded-xl bg-red-600 hover:bg-red-500 active:scale-[0.98] transition-all text-white text-[12.5px] font-bold flex items-center justify-center gap-1.5"
            >
              <IconPanel className="w-4 h-4" />
              Abrir panel
            </button>
            {!presentation && (
              <button
                onClick={startPresentation}
                className="py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 hover:border-red-500/45 text-zinc-100 text-[12.5px] font-bold flex items-center justify-center gap-1.5"
              >
                <IconPresentation className="w-4 h-4 text-red-400" />
                Presentación
              </button>
            )}
          </div>
        </section>
      ) : (
        <div className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-black led-red-glow" data-tour="hero">
          <img src={assetUrl('/images/logo-dark.jpeg')} alt="Extreme Kart Pro Autolavado" className="w-full h-36 object-cover object-center opacity-95" />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-3.5 flex items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-red-400">10 sellos = 1 lavado gratis</p>
              <h1 className="font-display font-bold text-[18px] text-white leading-tight">Crea tu tarjeta de miembro</h1>
            </div>
            <button
              onClick={() => setLoginOpen(true)}
              className="shrink-0 px-3 py-2 rounded-xl bg-red-600 hover:bg-red-500 active:scale-95 transition-all text-white text-[12px] font-bold flex items-center gap-1"
            >
              Entrar
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {birthday && me && (
        <button
          onClick={() => navigate('reservas')}
          className="w-full rounded-2xl bg-gradient-to-r from-pink-950/75 via-red-950/55 to-zinc-900 border border-pink-500/45 p-3.5 text-left flex items-center gap-3"
        >
          <div className="h-10 w-10 rounded-xl bg-pink-500/25 border border-pink-400/40 flex items-center justify-center text-pink-200 shrink-0">
            <IconCake className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-display font-bold text-white">¡Feliz cumpleaños, {firstName(me.name)}! 🎉</div>
            <p className="text-[11.5px] text-pink-200/90 leading-snug mt-0.5">
              Reserva hoy cualquier servicio con <strong>{data.birthdayPromo.discountPercent}% de descuento</strong>.
            </p>
          </div>
          <ChevronRight className="w-4 h-4 text-pink-300 shrink-0" />
        </button>
      )}

      <button
        onClick={() => navigate('cola')}
        className="w-full rounded-2xl bg-[#121216] border border-zinc-800 hover:border-red-500/45 px-3.5 py-2.5 flex items-center justify-between gap-2 transition-colors text-left"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-red-600/15 border border-red-500/35 flex items-center justify-center text-red-400 shrink-0">
            <IconQueue className="w-[18px] h-[18px]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse-soft" />
              <span className="text-[13px] font-bold text-white">Cola de espera en vivo</span>
            </div>
            <p className="text-[11.5px] text-zinc-400 truncate">
              {inBayCount} en bahía · {waitingCount} en espera · ~{waitMin} min
            </p>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
      </button>

      {me &&
        (myBooking ? (
          <section className="rounded-2xl bg-[#121216] border border-zinc-800 p-3.5 space-y-3" aria-label="Seguimiento de tu vehículo" data-tour="tracker">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className={`h-2 w-2 rounded-full ${myBooking.stage === 'listo' ? 'bg-emerald-400' : 'bg-red-500 animate-pulse-soft'}`} />
                  <span className="text-[11px] font-bold uppercase tracking-widest text-red-400">
                    {isToday ? 'Seguimiento' : 'Próxima reserva'} · #{myBooking.id}
                  </span>
                </div>
                <h2 className="font-display font-bold text-[16px] text-white mt-0.5 truncate">
                  {myBooking.vehicleModel} <span className="text-zinc-400 font-sans text-[12px] font-semibold">({myBooking.plate})</span>
                </h2>
                <p className="text-[12px] text-zinc-400">
                  {myBooking.serviceName} ·{' '}
                  {myBooking.isWalkIn ? 'Sin cita' : `${isToday ? 'Hoy' : formatDateShort(myBooking.date)} ${myBooking.timeSlot}`}
                  {myBooking.bay ? ` · Bahía ${myBooking.bay}` : ''}
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                  myBooking.stage === 'listo'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-red-600/20 text-red-300 border border-red-500/35'
                }`}
              >
                {myBooking.stage === 'listo' ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                {STAGE_LABELS[myBooking.stage].short}
              </span>
            </div>

            {isToday && (
              <>
                <div className="grid grid-cols-4 gap-1.5">
                  {TRACK_STAGES.map((st, idx) => {
                    const done = idx <= stageIdx;
                    return (
                      <div key={st} className="space-y-1">
                        <div className={`h-1.5 rounded-full ${done ? (myBooking.stage === 'listo' ? 'bg-emerald-400' : 'bg-red-500') : 'bg-zinc-800'}`} />
                        <div className={`text-[10.5px] font-semibold text-center truncate ${done ? 'text-zinc-200' : 'text-zinc-600'}`}>
                          {STAGE_LABELS[st].short}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <p className="text-[12px] text-zinc-300 bg-zinc-900/80 border border-zinc-800/80 rounded-xl px-3 py-2">
                  {STAGE_LABELS[myBooking.stage].desc}
                </p>
              </>
            )}

            <div className="flex items-center justify-between gap-2 text-[11.5px] text-zinc-400">
              <span>
                Total <strong className="text-zinc-100">{formatBrl(myBooking.totalBrl)}</strong>
              </span>
              <PaymentBadge paid={!!myBooking.payment} />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setReceiptBookingId(myBooking.id)}
                className="py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[12px] font-semibold"
              >
                Comprobante
              </button>
              <button
                onClick={() => navigate(isToday ? 'cola' : 'reservas')}
                className="py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[12px] font-semibold flex items-center justify-center gap-1"
              >
                {isToday ? 'Ver cola' : 'Mis reservas'}
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </section>
        ) : (
          <section className="rounded-2xl bg-[#121216] border border-zinc-800 p-3.5">
            <p className="text-[13px] font-bold text-white">Sin lavados en curso</p>
            <p className="text-[12px] text-zinc-400 mt-0.5">Reserva tu próximo turno y sigue cada etapa en vivo.</p>
          </section>
        ))}

      <div className={`grid gap-2 ${rewardsOn ? 'grid-cols-4' : 'grid-cols-3'}`}>
        {[
          { label: 'Servicios', icon: IconDrop, screen: 'servicios' as const },
          { label: 'Reservar', icon: IconCalendar, screen: 'reservas' as const },
          ...(rewardsOn ? [{ label: 'Premios', icon: IconGift, screen: 'fidelidad' as const }] : []),
          { label: 'Tienda', icon: IconBag, screen: 'tienda' as const },
        ].map(({ label, icon: Icon, screen }) => (
          <button
            key={screen}
            onClick={() => navigate(screen)}
            className="rounded-2xl bg-[#121216] border border-zinc-800 hover:border-red-500/40 py-3 px-1 flex flex-col items-center gap-1.5 transition-colors active:scale-95"
          >
            <div className="h-9 w-9 rounded-xl bg-red-600/15 border border-red-500/30 flex items-center justify-center text-red-400">
              <Icon className="w-[19px] h-[19px]" />
            </div>
            <span className="text-[11.5px] font-semibold text-zinc-200">{label}</span>
          </button>
        ))}
      </div>

      <div className="rounded-2xl bg-zinc-900/60 border border-zinc-800/80 px-3.5 py-2.5 flex items-center gap-2.5">
        <ShieldCheck className="w-4 h-4 text-red-400 shrink-0" />
        <p className="text-[11.5px] text-zinc-400 leading-snug">
          Productos <strong className="text-zinc-200">pH neutro</strong> y microfibra profesional. En caja aceptamos{' '}
          <strong className="text-zinc-200">R$, $ y Bs.</strong>
        </p>
      </div>
    </div>
  );
};
