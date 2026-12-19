import React, { useMemo, useState } from 'react';
import { Award, Copy, Gift, Info, ScanLine, Search, Sparkles, Stamp, Ticket, UserRound } from 'lucide-react';
import { MemberCard } from '../components/card/MemberCard';
import { BTN_PRIMARY, INPUT } from '../components/styles';
import { EmptyState, FlashMessage } from '../components/ui';
import { useApp } from '../context/app-context';
import { REWARDS_CATALOG } from '../data/catalog';
import { useFlash } from '../hooks/useFlash';
import { couponValueLabel, isCouponExhausted, isCouponExpired } from '../lib/coupons';
import { formatDateShort, formatDateTime } from '../lib/dates';
import { STAMPS_PER_CARD, tierProgress } from '../lib/loyalty';
import { rewardsForClient } from '../state/selectors';
import type { ClientRecord } from '../types';
import { assetUrl } from '../lib/assetUrl';

const RewardsCatalog: React.FC<{ client: ClientRecord | null; onRedeem?: (rewardId: string) => void }> = ({ client, onRedeem }) => {
  const [confirmId, setConfirmId] = useState<string | null>(null);
  return (
    <section className="space-y-2.5" data-tour="rewards">
      <div className="flex items-center gap-1.5">
        <Award className="w-4 h-4 text-red-400" />
        <h2 className="font-display font-bold text-[16px] text-white">Catálogo de premios</h2>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {REWARDS_CATALOG.map((rw) => {
          const canAfford = !!client && client.points >= rw.pointsCost;
          const confirming = confirmId === rw.id;
          return (
            <article key={rw.id} className="rounded-2xl bg-[#121216] border border-zinc-800 overflow-hidden flex flex-col">
              {rw.image ? (
                <div className="h-24 w-full bg-black relative overflow-hidden">
                  <img src={assetUrl(rw.image)} alt="" className="w-full h-full object-cover" />
                  {rw.tag && (
                    <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/75 text-[10.5px] font-bold uppercase text-red-300 border border-red-500/35">
                      {rw.tag}
                    </span>
                  )}
                </div>
              ) : (
                <div className="h-20 w-full carbon-surface relative flex items-center justify-center border-b border-zinc-800/70">
                  {rw.grant === 'freeWash' ? <Gift className="w-6 h-6 text-amber-300" /> : <Sparkles className="w-6 h-6 text-red-400" />}
                  {rw.tag && (
                    <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-red-600/20 text-[10.5px] font-bold uppercase text-red-300 border border-red-500/35">
                      {rw.tag}
                    </span>
                  )}
                </div>
              )}
              <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                <div>
                  <h3 className="text-[12.5px] font-bold text-white leading-tight">{rw.title}</h3>
                  <p className="text-[11px] text-zinc-400 mt-0.5 leading-snug">{rw.subtitle}</p>
                </div>
                {onRedeem && confirming ? (
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      onClick={() => {
                        onRedeem(rw.id);
                        setConfirmId(null);
                      }}
                      className="py-1.5 rounded-lg bg-red-600 text-white text-[11.5px] font-bold"
                    >
                      Canjear
                    </button>
                    <button onClick={() => setConfirmId(null)} className="py-1.5 rounded-lg bg-zinc-800 text-zinc-200 text-[11.5px] font-bold">
                      No
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => onRedeem && canAfford && setConfirmId(rw.id)}
                    disabled={!onRedeem || !canAfford}
                    className={`w-full py-1.5 rounded-lg text-[11.5px] font-bold transition-all ${
                      onRedeem && canAfford ? 'bg-red-600 hover:bg-red-500 text-white' : 'bg-zinc-900 border border-zinc-800 text-zinc-500'
                    }`}
                  >
                    {rw.pointsCost} pts{onRedeem && canAfford ? ' · Canjear' : ''}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};

const MyRewards: React.FC<{ client: ClientRecord }> = ({ client }) => {
  const { data, today } = useApp();
  const [copied, setCopied] = useState<string | null>(null);
  const pickups = rewardsForClient(data.rewardCoupons, client.id);
  const personal = data.dynamicCoupons.filter((c) => c.ownerClientId === client.id);
  if (pickups.length === 0 && personal.length === 0) return null;

  const copy = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => undefined);
    setCopied(code);
    window.setTimeout(() => setCopied(null), 1800);
  };

  return (
    <section className="space-y-2">
      <div className="flex items-center gap-1.5">
        <Ticket className="w-4 h-4 text-emerald-400" />
        <h2 className="font-display font-bold text-[15px] text-white">Mis premios</h2>
      </div>
      {pickups.map((rc) => (
        <div
          key={rc.id}
          className={`rounded-xl bg-[#121216] border border-dashed p-3 flex items-center justify-between gap-2 ${
            rc.used ? 'border-zinc-700 opacity-60' : 'border-emerald-500/45'
          }`}
        >
          <div className="min-w-0">
            <div className="text-[12.5px] font-bold text-white truncate">{rc.rewardTitle}</div>
            <div className="font-mono text-[14px] font-bold text-emerald-400 mt-0.5">{rc.code}</div>
            <div className="text-[11px] text-zinc-500">
              {rc.used ? `Entregado ${formatDateTime(rc.usedAt ?? rc.redeemedAt)}` : 'Muéstralo en recepción para retirarlo'}
            </div>
          </div>
          {!rc.used && (
            <button
              onClick={() => copy(rc.code)}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[11.5px] font-semibold text-zinc-200 flex items-center gap-1 shrink-0"
            >
              <Copy className="w-3.5 h-3.5" />
              {copied === rc.code ? 'Copiado' : 'Copiar'}
            </button>
          )}
        </div>
      ))}
      {personal.map((c) => {
        const status = isCouponExhausted(c) ? 'Usado' : isCouponExpired(c, today) ? 'Vencido' : `Vence ${formatDateShort(c.expiresAt)}`;
        const usable = status.startsWith('Vence');
        return (
          <div
            key={c.id}
            className={`rounded-xl bg-[#121216] border border-dashed p-3 flex items-center justify-between gap-2 ${
              usable ? 'border-red-500/45' : 'border-zinc-700 opacity-60'
            }`}
          >
            <div className="min-w-0">
              <div className="text-[12.5px] font-bold text-white truncate">Cupón personal {couponValueLabel(c)}</div>
              <div className="font-mono text-[14px] font-bold text-red-300 mt-0.5">{c.code}</div>
              <div className="text-[11px] text-zinc-500">{usable ? `${status} · úsalo al reservar` : status}</div>
            </div>
            {usable && (
              <button
                onClick={() => copy(c.code)}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[11.5px] font-semibold text-zinc-200 flex items-center gap-1 shrink-0"
              >
                <Copy className="w-3.5 h-3.5" />
                {copied === c.code ? 'Copiado' : 'Copiar'}
              </button>
            )}
          </div>
        );
      })}
    </section>
  );
};

const HowItWorks: React.FC = () => (
  <div className="rounded-2xl bg-zinc-900/60 border border-zinc-800 p-3 text-[12px] text-zinc-400 space-y-1">
    <div className="flex items-center gap-1.5 text-zinc-200 font-bold">
      <Stamp className="w-4 h-4 text-red-400" /> Cómo funciona
    </div>
    <p>Cada servicio pagado suma 1 sello y 35 puntos. El sello se acredita cuando caja confirma tu pago.</p>
    <p>Con {STAMPS_PER_CARD} sellos ganas 1 lavado gratis (servicios Básicos) y empiezas una tarjeta nueva.</p>
  </div>
);

const ClientLoyalty: React.FC<{ client: ClientRecord }> = ({ client }) => {
  const { redeemReward, navigate } = useApp();
  const { flash, report } = useFlash(6000);
  const progress = tierProgress(client.totalWashes);

  const redeem = (rewardId: string) => {
    const res = redeemReward(rewardId);
    if (!res.ok) return report(res);
    report(
      res,
      res.grant === 'freeWash'
        ? '¡Listo! Sumamos 1 lavado gratis a tu tarjeta.'
        : res.grant === 'coupon'
          ? `¡Canjeado! Tu cupón es ${res.code}. Úsalo al reservar.`
          : `¡Canjeado! Muestra el código ${res.code} en recepción.`
    );
  };

  return (
    <div className="px-3.5 py-3.5 space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="font-display font-bold text-[20px] text-white leading-tight">Fidelidad y premios</h1>
          <p className="text-[12px] text-zinc-400 mt-0.5">
            Nivel <strong className="text-red-400">{client.tier}</strong> · {client.totalWashes} lavados acumulados
          </p>
        </div>
        <div className="rounded-xl bg-red-600/15 border border-red-500/40 px-2.5 py-1.5 text-right shrink-0">
          <div className="text-[10.5px] font-bold uppercase tracking-wider text-red-300">Puntos</div>
          <div className="font-display font-bold text-[18px] text-white leading-none mt-0.5">{client.points}</div>
        </div>
      </div>

      <MemberCard client={client} />

      {client.freeWashesAvailable > 0 && (
        <div className="rounded-2xl bg-gradient-to-r from-amber-500/20 to-zinc-900 border border-amber-400/50 p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Gift className="w-6 h-6 text-amber-300 shrink-0" />
            <div>
              <div className="font-display font-bold text-[14px] text-white leading-tight">
                Tienes {client.freeWashesAvailable} lavado{client.freeWashesAvailable === 1 ? '' : 's'} gratis
              </div>
              <div className="text-[11.5px] text-amber-100/80">Actívalo al reservar un servicio Básico.</div>
            </div>
          </div>
          <button onClick={() => navigate('reservas')} className="px-3 py-2 rounded-xl bg-amber-400 text-black text-[12px] font-bold shrink-0">
            Reservar
          </button>
        </div>
      )}

      <div className="rounded-xl bg-[#121216] border border-zinc-800 px-3 py-2.5">
        <div className="flex items-center justify-between text-[11.5px] text-zinc-400">
          <span>{progress.next ? `Próximo nivel: ${progress.next}` : 'Nivel máximo alcanzado'}</span>
          <span className="font-bold text-zinc-200">
            {Math.min(client.totalWashes, progress.target)}/{progress.target}
          </span>
        </div>
        <div
          className="h-1.5 rounded-full bg-zinc-800 mt-1.5 overflow-hidden"
          role="progressbar"
          aria-valuenow={progress.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Progreso de nivel"
        >
          <div className="h-full bg-red-500 rounded-full transition-all" style={{ width: `${progress.percent}%` }} />
        </div>
      </div>

      <HowItWorks />
      <FlashMessage flash={flash} />
      <MyRewards client={client} />
      <RewardsCatalog client={client} onRedeem={redeem} />
    </div>
  );
};

const StaffLoyalty: React.FC = () => {
  const { data, can, redeemReward, setScannerOpen } = useApp();
  const [q, setQ] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { flash, report } = useFlash(6000);
  const selected = data.clients.find((c) => c.id === selectedId) ?? null;

  const results = useMemo(() => {
    const term = q.trim().toUpperCase().replace(/[\s-]/g, '');
    if (term.length < 2) return [];
    return data.clients
      .filter((c) => c.name.toUpperCase().replace(/\s/g, '').includes(term) || c.id.includes(term) || c.savedPlates.some((p) => p.includes(term)))
      .slice(0, 6);
  }, [data.clients, q]);

  return (
    <div className="px-3.5 py-3.5 space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="font-display font-bold text-[20px] text-white leading-tight">Sellos y premios</h1>
          <p className="text-[12px] text-zinc-400 mt-0.5">Consulta la tarjeta de un cliente</p>
        </div>
        {can('canUseScanner') && (
          <button
            onClick={() => setScannerOpen(true)}
            className="px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white text-[12px] font-bold flex items-center gap-1 shrink-0"
          >
            <ScanLine className="w-4 h-4 text-emerald-400" />
            Escáner
          </button>
        )}
      </div>

      <div className="rounded-xl bg-sky-500/10 border border-sky-500/35 px-3 py-2 text-[12px] text-sky-100 flex items-start gap-2">
        <Info className="w-4 h-4 shrink-0 mt-px" />
        <span>Los sellos se suman solos cuando el administrador confirma el pago de un servicio. Nadie puede sumarlos a mano.</span>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
        <label htmlFor="ly-q" className="sr-only">Buscar cliente</label>
        <input id="ly-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre, ID (EKP…) o placa" className={`${INPUT} pl-9`} />
      </div>
      {results.length > 0 && (
        <ul className="rounded-xl border border-zinc-800 divide-y divide-zinc-800 overflow-hidden">
          {results.map((c) => (
            <li key={c.id}>
              <button
                onClick={() => {
                  setSelectedId(c.id);
                  setQ('');
                }}
                className="w-full text-left px-3 py-2 bg-zinc-950 hover:bg-zinc-900 text-[12.5px]"
              >
                <span className="font-semibold text-white">{c.name}</span>{' '}
                <span className="text-zinc-500 font-mono">
                  {c.id} · {c.stamps}/10
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {selected ? (
        <div className="space-y-3">
          <MemberCard client={selected} animate={false} />
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-zinc-900/70 border border-zinc-800 py-2">
              <div className="text-[10.5px] text-zinc-500">Sellos</div>
              <div className="text-[14px] font-bold text-white">
                {selected.stamps}/{STAMPS_PER_CARD}
              </div>
            </div>
            <div className="rounded-xl bg-zinc-900/70 border border-zinc-800 py-2">
              <div className="text-[10.5px] text-zinc-500">Gratis</div>
              <div className="text-[14px] font-bold text-amber-300">{selected.freeWashesAvailable}</div>
            </div>
            <div className="rounded-xl bg-zinc-900/70 border border-zinc-800 py-2">
              <div className="text-[10.5px] text-zinc-500">Puntos</div>
              <div className="text-[14px] font-bold text-white">{selected.points}</div>
            </div>
          </div>
          <FlashMessage flash={flash} />
          <MyRewards client={selected} />
          <RewardsCatalog
            client={selected}
            onRedeem={
              can('canManageClients')
                ? (rewardId) => {
                    const res = redeemReward(rewardId, selected.id);
                    report(res, res.ok ? `Canjeado para ${selected.name}${res.code ? ` · código ${res.code}` : ''}.` : undefined);
                  }
                : undefined
            }
          />
        </div>
      ) : (
        <>
          <HowItWorks />
          <RewardsCatalog client={null} />
        </>
      )}
    </div>
  );
};

export const LoyaltyScreen: React.FC = () => {
  const { me, isStaff, setLoginOpen } = useApp();
  if (isStaff) return <StaffLoyalty />;
  if (me) return <ClientLoyalty client={me} />;
  return (
    <div className="px-3.5 py-4 space-y-4">
      <EmptyState
        icon={<UserRound className="w-8 h-8" />}
        title="Entra para ver tu tarjeta"
        hint="Tu tarjeta de miembro guarda tus sellos y puntos."
        action={
          <button onClick={() => setLoginOpen(true)} className={`${BTN_PRIMARY} px-4 py-2 text-[13px]`}>
            Entrar
          </button>
        }
      />
      <HowItWorks />
      <RewardsCatalog client={null} />
    </div>
  );
};
