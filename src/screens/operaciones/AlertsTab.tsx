import React from 'react';
import { Play } from 'lucide-react';
import { FlashMessage } from '../../components/ui';
import { useApp } from '../../context/app-context';
import { useFlash } from '../../hooks/useFlash';
import { formatDateTime } from '../../lib/dates';

export const AlertsTab: React.FC = () => {
  const { data, toggleAlert, runAlert } = useApp();
  const { flash, report } = useFlash();
  return (
    <div className="space-y-2">
      <p className="text-[12px] text-zinc-400">
        Las alertas activas se revisan solas cada minuto mientras alguien del equipo tiene la app abierta. Morosos e inactivos se envían una vez al día.
      </p>
      <FlashMessage flash={flash} />
      {data.alertRules.map((rule) => (
        <div key={rule.id} className="rounded-2xl bg-[#121216] border border-zinc-800 p-3.5 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-[13px] font-bold text-white leading-tight">{rule.title}</h3>
              <p className="text-[11.5px] text-zinc-400 mt-0.5">{rule.description}</p>
              <div className="text-[11px] text-zinc-500 mt-1">{rule.lastRun ? `Último envío: ${formatDateTime(rule.lastRun)}` : 'Sin envíos todavía'}</div>
            </div>
            <button
              role="switch"
              aria-checked={rule.enabled}
              aria-label={`${rule.title}: ${rule.enabled ? 'activa' : 'apagada'}`}
              onClick={() => report(toggleAlert(rule.id))}
              className={`px-2 py-0.5 rounded-full text-[11px] font-bold border shrink-0 ${
                rule.enabled ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300' : 'bg-zinc-900 border-zinc-700 text-zinc-400'
              }`}
            >
              {rule.enabled ? 'Activa' : 'Apagada'}
            </button>
          </div>
          <button
            onClick={() => report(runAlert(rule.id), 'Alerta ejecutada. El resumen quedó en Mensajes.')}
            className="w-full py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 hover:border-red-500/40 text-[12px] font-bold text-zinc-200 flex items-center justify-center gap-1"
          >
            <Play className="w-3 h-3 text-red-400" />
            Ejecutar ahora
          </button>
        </div>
      ))}
    </div>
  );
};
