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

/** Chip EMV dibujado (no es imagen: se ve nítido en cualquier pantalla). */
const CardChip: React.FC<{ gradientId: string }> = ({ gradientId }) => (
  <svg viewBox="0 0 48 36" className="w-full h-auto" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#f6dc8b" />
        <stop offset="0.45" stopColor="#c9a24a" />
        <stop offset="1" stopColor="#8a6a26" />
      </linearGradient>
    </defs>
    <rect x="0.5" y="0.5" width="47" height="35" rx="6" fill={`url(#${gradientId})`} stroke="#6b5220" strokeWidth="0.8" />
    <g fill="none" stroke="#6b5220" strokeWidth="1" opacity="0.85">
      <path d="M0 12h14M0 24h14M34 12h14M34 24h14" />
      <path d="M14 0v36M34 0v36" />
      <rect x="18" y="9" width="12" height="18" rx="3" />
    </g>
  </svg>
);

/** Símbolo de pago sin contacto (ondas). */
const Contactless: React.FC = () => (
  <svg viewBox="0 0 24 24" className="h-[4.6cqw] w-[4.6cqw]" aria-hidden="true" focusable="false">
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d="M8.5 8.8a4.6 4.6 0 0 1 0 6.4" />
      <path d="M11.8 6.4a8 8 0 0 1 0 11.2" />
      <path d="M15.1 4a11.4 11.4 0 0 1 0 16" />
    </g>
  </svg>
);

interface MemberCardProps {
  client: Pick<ClientRecord, 'id' | 'name' | 'stamps' | 'totalWashes' | 'tier'>;
  /** false = solo muestra el estado actual (vista del personal). */
  animate?: boolean;
  onClick?: () => void;
}

/**
 * Tarjeta de miembro estilo tarjeta prepago: nombre en relieve, ID de miembro
 * y 10 casillas de sello. Los sellos nuevos entran con un golpe seco: solo
 * aparece la tinta, nunca el sello de goma.
 */
export const MemberCard: React.FC<MemberCardProps> = ({ client, animate = true, onClick }) => {
  const idPrefix = `ekp${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const view = useStampTimeline(client.id, client.stamps, client.totalWashes, animate);
  const cells = Array.from({ length: STAMPS_PER_CARD }, (_, i) => i + 1);
  const label = `Tarjeta de miembro de ${client.name}, ID ${client.id}, nivel ${client.tier}, ${client.stamps} de ${STAMPS_PER_CARD} sellos.`;

  const card = (
    <div className={`member-card ${TIER_CLASS[client.tier]}`}>
      <InkFilters idPrefix={idPrefix} />

      {/* Fila superior: marca y nivel */}
      <div className="absolute left-[6%] right-[6%] top-[7%] flex items-start justify-between" aria-hidden="true">
        <div>
          <div className="member-card__wordmark">
            EXTREME KART <span className="text-red-500">PRO</span>
          </div>
          <div className="member-card__caption mt-[1cqw]">Tarjeta de miembro</div>
        </div>
        <div className="flex items-center gap-[1.4cqw] text-zinc-200/90">
          <span className={`member-card__tier ${client.tier === 'Campeón Pro' ? 'text-amber-300' : 'text-zinc-200'}`}>
            {client.tier}
          </span>
          <Contactless />
        </div>
      </div>

      {/* Centro: chip + casillas de sello */}
      <div className="absolute left-[6%] right-[6%] top-[27%] flex items-center gap-[3.2cqw]" aria-hidden="true">
        <div className="w-[10.5cqw] shrink-0">
          <CardChip gradientId={`${idPrefix}-chip`} />
        </div>
        <div className="member-card__grid flex-1">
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

      {/* Fila inferior: titular e ID */}
      <div className="absolute left-[6%] right-[6%] bottom-[7%] flex items-end justify-between gap-[2cqw]" aria-hidden="true">
        <div className="min-w-0">
          <div className="member-card__caption">Titular</div>
          <div className="emboss member-card__name truncate">{client.name}</div>
          <div className="emboss member-card__id mt-[0.8cqw]">ID: {client.id}</div>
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
