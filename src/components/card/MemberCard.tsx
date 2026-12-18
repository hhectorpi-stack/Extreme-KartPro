import React, { useId } from 'react';
import { Gift } from 'lucide-react';
import { useStampTimeline } from '../../hooks/useStampTimeline';
import { STAMPS_PER_CARD } from '../../lib/loyalty';
import type { ClientRecord } from '../../types';
import { InkFilters, InkStamp } from './InkStamp';

const TIER_CLASS: Record<ClientRecord['tier'], string> = {
  Piloto: '',
  Turbo: 'member-card--turbo',
  'Campeón Pro': 'member-card--pro',
};

interface MemberCardProps {
  client: Pick<ClientRecord, 'id' | 'name' | 'stamps' | 'totalWashes' | 'tier'>;
  /** false = solo muestra el estado actual (vista del personal). */
  animate?: boolean;
  /** Presentación guiada: lo visto no se guarda en el dispositivo. */
  ephemeral?: boolean;
  onClick?: () => void;
}

/**
 * Tarjeta de miembro estilo tarjeta prepago: nombre en relieve, ID de miembro
 * y 10 casillas de sello. Los sellos nuevos entran con un golpe seco: solo
 * aparece la tinta, nunca el sello de goma.
 */
export const MemberCard: React.FC<MemberCardProps> = ({ client, animate = true, ephemeral = false, onClick }) => {
  const idPrefix = `ekp${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const view = useStampTimeline(client.id, client.stamps, client.totalWashes, animate, ephemeral);
  const cells = Array.from({ length: STAMPS_PER_CARD }, (_, i) => i + 1);
  const label = `Tarjeta de miembro de ${client.name}, ID ${client.id}, ${client.stamps} de ${STAMPS_PER_CARD} sellos.`;

  const card = (
    <div className={`member-card ${TIER_CLASS[client.tier]}`}>
      <InkFilters idPrefix={idPrefix} />

      {/* Fila superior: marca */}
      <div className="absolute left-[6%] right-[6%] top-[7%]" aria-hidden="true">
        <div className="member-card__wordmark">
          EXTREME KART <span className="text-red-500">PRO</span>
        </div>
        <div className="member-card__caption mt-[1cqw]">Tarjeta de miembro</div>
      </div>

      {/* Centro: casillas de sello */}
      <div className="absolute left-[6%] right-[6%] top-[25%] flex justify-center" aria-hidden="true">
        <div className="member-card__grid w-[76cqw]">
          {cells.map((n) => {
            const isFree = n === STAMPS_PER_CARD;
            const stamped = n <= view.shown;
            const slamming = view.slamCell === n;
            return (
              <div
                key={n}
                className={`stamp-cell${isFree ? ' stamp-cell--free' : ''}${stamped ? ' is-stamped' : ''}${slamming ? ' is-slamming' : ''}`}
              >
                {stamped ? (
                  <InkStamp key={slamming ? `slam-${view.slamKey}` : 'static'} idPrefix={idPrefix} index={n - 1} />
                ) : isFree ? (
                  <div className="flex flex-col items-center">
                    <Gift className="w-[4cqw] h-[4cqw]" />
                    <span className="stamp-cell__free-label">GRATIS</span>
                  </div>
                ) : (
                  <span className="stamp-cell__num">{n}</span>
                )}
                {slamming && <span key={`burst-${view.slamKey}`} className="stamp-burst" />}
              </div>
            );
          })}
        </div>
      </div>

      {/* Fila inferior: nombre e ID */}
      <div className="absolute left-[6%] right-[6%] bottom-[7%] flex items-end justify-between gap-[2cqw]" aria-hidden="true">
        <div className="min-w-0">
          <div className="emboss member-card__name truncate">{client.name}</div>
          <div className="member-card__id mt-[1cqw]">ID {client.id}</div>
        </div>
        <div className="text-right shrink-0">
          <div className="member-card__caption">10 sellos</div>
          <div className="font-display font-bold italic text-[3.4cqw] text-amber-300 leading-none mt-[0.6cqw]">= 1 GRATIS</div>
        </div>
      </div>

      {view.celebrate && (
        <div className="member-card__celebrate" aria-hidden="true">
          <div className="font-display font-bold italic text-[7cqw] text-white leading-none">¡TARJETA COMPLETA!</div>
          <div className="mt-[2cqw] px-[3cqw] py-[1cqw] rounded-full border border-amber-400/60 bg-amber-400/15 font-display font-bold text-[3.6cqw] tracking-[0.12em] text-amber-300">
            GANASTE 1 LAVADO GRATIS
          </div>
        </div>
      )}
    </div>
  );

  return (
    <section aria-label={label} className="relative">
      {onClick ? (
        <button type="button" onClick={onClick} className="block w-full text-left rounded-2xl active:scale-[0.99] transition-transform focus-visible:outline-2 focus-visible:outline-red-500">
          {card}
        </button>
      ) : (
        card
      )}
      <p className="sr-only" aria-live="polite">
        {view.announce}
      </p>
    </section>
  );
};
