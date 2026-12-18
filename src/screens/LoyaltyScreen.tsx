import React, { useState } from 'react';
import { Award, CheckCircle2, Copy, Gift, QrCode, Sparkles, Ticket } from 'lucide-react';
import { LoyaltyCard } from '../components/LoyaltyCard';
import { useApp } from '../context/AppContext';
import { REWARDS_CATALOG } from '../data/catalog';

export const LoyaltyScreen: React.FC = () => {
  const { customer, claimFreeWash, coupons, redeemReward, setQrModalOpen } = useApp();
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const handleRedeem = (rewardId: string) => {
    const res = redeemReward(rewardId);
    if (res.ok && res.coupon) {
      setFeedback({ type: 'ok', text: `¡Premio canjeado! Código: ${res.coupon.code}` });
    } else {
      setFeedback({ type: 'err', text: res.error || 'No se pudo canjear.' });
    }
    window.setTimeout(() => setFeedback(null), 4000);
  };

  const copyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => undefined);
    setCopiedCode(code);
    window.setTimeout(() => setCopiedCode(null), 1800);
  };

  const nextTierTarget = customer.totalWashes < 10 ? 10 : customer.totalWashes < 30 ? 30 : customer.totalWashes;
  const tierProgress = Math.min(100, Math.round((customer.totalWashes / nextTierTarget) * 100));

  return (
    <div className="px-3.5 py-3.5 space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="font-display font-bold text-[20px] text-white leading-tight">
            Fidelidad & Premios
          </h1>
          <p className="text-[11px] text-zinc-400 mt-0.5">
            Nivel <strong className="text-red-400">{customer.tier}</strong> · {customer.totalWashes} lavados acumulados
          </p>
        </div>
        <div className="rounded-xl bg-red-600/15 border border-red-500/40 px-2.5 py-1.5 text-right shrink-0">
          <div className="text-[9px] font-bold uppercase tracking-wider text-red-300">Puntos</div>
          <div className="font-display font-bold text-[17px] text-white leading-none mt-0.5">
            {customer.points}
          </div>
        </div>
      </div>

      {/* Tarjeta digital idéntica a la física */}
      <LoyaltyCard stamps={customer.stamps} tier={customer.tier} />

      {/* Lavados gratis desbloqueados */}
      {customer.freeWashesAvailable > 0 && (
        <div className="rounded-2xl bg-gradient-to-r from-red-600 to-red-700 p-3.5 flex items-center justify-between gap-3 shadow-lg shadow-red-900/40">
          <div className="flex items-center gap-2.5">
            <Gift className="w-6 h-6 text-white shrink-0" />
            <div>
              <div className="font-display font-bold text-[14px] text-white leading-tight">
                ¡Tienes {customer.freeWashesAvailable} lavado gratis!
              </div>
              <div className="text-[10.5px] text-red-100">
                Genera tu cupón QR para mostrar en caja.
              </div>
            </div>
          </div>
          <button
            onClick={claimFreeWash}
            className="px-3 py-2 rounded-xl bg-black/35 hover:bg-black/50 text-white text-[11px] font-bold shrink-0"
          >
            Canjear
          </button>
        </div>
      )}

      {/* Acción de Escáner QR / Sumar sello */}
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => setQrModalOpen(true)}
          className="py-2.5 px-3 rounded-xl bg-zinc-900 border border-red-500/40 hover:bg-red-600/15 text-white text-[11.5px] font-bold flex items-center justify-center gap-1.5 transition-colors"
        >
          <QrCode className="w-4 h-4 text-red-400" />
          Escanear QR / Cupón
        </button>
        <div className="rounded-xl bg-[#121216] border border-zinc-800 px-3 py-2 flex flex-col justify-center">
          <div className="flex items-center justify-between text-[10px] text-zinc-400">
            <span>Próx. nivel</span>
            <span className="font-bold text-zinc-200">{tierProgress}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-zinc-800 mt-1 overflow-hidden">
            <div className="h-full bg-red-500 rounded-full transition-all" style={{ width: `${tierProgress}%` }} />
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl px-3 py-2 text-[11.5px] font-semibold border flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
              : 'bg-red-950/50 border-red-500/40 text-red-200'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {feedback.text}
        </div>
      )}

      {/* Catálogo de premios */}
      <section className="space-y-2.5">
        <div className="flex items-center gap-1.5">
          <Award className="w-4 h-4 text-red-400" />
          <h2 className="font-display font-bold text-[15.5px] text-white">Catálogo de Premios</h2>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {REWARDS_CATALOG.map((rw) => {
            const canAfford = customer.points >= rw.pointsCost;
            return (
              <article
                key={rw.id}
                className="rounded-2xl bg-[#121216] border border-zinc-800 overflow-hidden flex flex-col"
              >
                {rw.image ? (
                  <div className="h-24 w-full bg-black relative overflow-hidden">
                    <img src={rw.image} alt={rw.title} className="w-full h-full object-cover" />
                    {rw.tag && (
                      <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/75 text-[8.5px] font-bold uppercase text-red-300 border border-red-500/35">
                        {rw.tag}
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="h-20 w-full carbon-surface relative flex items-center justify-center border-b border-zinc-800/70">
                    <Sparkles className="w-6 h-6 text-red-400" />
                    {rw.tag && (
                      <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-red-600/20 text-[8.5px] font-bold uppercase text-red-300 border border-red-500/35">
                        {rw.tag}
                      </span>
                    )}
                  </div>
                )}

                <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                  <div>
                    <h3 className="text-[12px] font-bold text-white leading-tight">{rw.title}</h3>
                    <p className="text-[10px] text-zinc-400 mt-0.5 leading-snug">{rw.subtitle}</p>
                  </div>
                  <button
                    onClick={() => handleRedeem(rw.id)}
                    className={`w-full py-1.5 rounded-lg text-[10.5px] font-bold transition-all ${
                      canAfford
                        ? 'bg-red-600 hover:bg-red-500 text-white'
                        : 'bg-zinc-900 border border-zinc-800 text-zinc-500'
                    }`}
                  >
                    {rw.pointsCost} pts {canAfford ? '· Canjear' : ''}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Mis cupones canjeados */}
      {coupons.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center gap-1.5">
            <Ticket className="w-4 h-4 text-emerald-400" />
            <h2 className="font-display font-bold text-[15px] text-white">Mis Cupones</h2>
          </div>
          <div className="space-y-2">
            {coupons.map((cp) => (
              <div
                key={cp.id}
                className="rounded-xl bg-[#121216] border border-dashed border-emerald-500/45 p-3 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-[12px] font-bold text-white truncate">{cp.rewardTitle}</div>
                  <div className="font-mono text-[13px] font-bold text-emerald-400 mt-0.5">
                    {cp.code}
                  </div>
                </div>
                <button
                  onClick={() => copyCode(cp.code)}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[10.5px] font-semibold text-zinc-200 flex items-center gap-1 shrink-0"
                >
                  <Copy className="w-3 h-3" />
                  {copiedCode === cp.code ? 'Copiado' : 'Copiar'}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
