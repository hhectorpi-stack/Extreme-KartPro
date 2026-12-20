import React, { useState } from 'react';
import { Clock, Trash2, UserCheck, UserPlus } from 'lucide-react';
import { BTN_PRIMARY, INPUT, LABEL, SELECT } from '../../components/styles';
import { EmptyState, FlashMessage } from '../../components/ui';
import { useApp } from '../../context/app-context';
import { ROLE_CONFIGS } from '../../data/roles';
import { useFlash } from '../../hooks/useFlash';
import { STAFF_ROLES } from '../../lib/pins';
import { BAYS } from '../../lib/queue';
import type { StaffRole } from '../../types';

/** Entrada y salida del personal. Agregar o quitar personas es de la web. */
export const ShiftsTab: React.FC = () => {
  const { data, can, fullTools, addStaff, removeStaff, toggleCheckIn, assignStaffBay } = useApp();
  const canManage = can('canManageCash');
  const { flash, report } = useFlash();
  const [name, setName] = useState('');
  const [role, setRole] = useState<StaffRole>('operador');
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);

  return (
    <div className="space-y-2.5">
      {canManage && fullTools && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (report(addStaff(name, role), `${name.trim()} agregado al personal.`)) setName('');
          }}
          className="rounded-2xl bg-[#121216] border border-zinc-800 p-3 flex items-end gap-2"
        >
          <div className="flex-1 min-w-0">
            <label htmlFor="st-name" className={LABEL}>Nombre</label>
            <input id="st-name" value={name} onChange={(e) => setName(e.target.value)} className={INPUT} />
          </div>
          <div>
            <label htmlFor="st-role" className={LABEL}>Rol</label>
            <select id="st-role" value={role} onChange={(e) => setRole(e.target.value as StaffRole)} className={SELECT}>
              {STAFF_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_CONFIGS[r].shortLabel}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" aria-label="Agregar personal" className={`${BTN_PRIMARY} h-[38px] px-3`}>
            <UserPlus className="w-4 h-4" />
          </button>
        </form>
      )}
      <FlashMessage flash={flash} />
      {data.staffShifts.length === 0 && <EmptyState icon={<UserCheck className="w-8 h-8" />} title="No hay personal registrado" />}
      {data.staffShifts.map((sh) => (
        <div
          key={sh.id}
          className={`rounded-2xl border p-3 flex items-center justify-between gap-2 bg-[#121216] ${sh.active ? 'border-emerald-500/35' : 'border-zinc-800'}`}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-bold text-white truncate">{sh.staffName}</span>
              <span className="text-[10.5px] uppercase font-bold px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300">{ROLE_CONFIGS[sh.role].shortLabel}</span>
            </div>
            <div className="text-[11px] text-zinc-400 mt-0.5 flex items-center gap-2">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3 text-red-400" />
                {sh.active ? `Entró ${sh.checkIn}` : sh.checkOut ? `Salió ${sh.checkOut}` : 'Sin registro hoy'}
              </span>
              <span aria-hidden>•</span>
              <span>{sh.washesCompleted} entregados</span>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {sh.role === 'operador' && canManage && (
              <select
                aria-label={`Bahía de ${sh.staffName}`}
                value={sh.bay ?? ''}
                onChange={(e) => report(assignStaffBay(sh.id, e.target.value ? Number(e.target.value) : undefined))}
                className="rounded-lg bg-zinc-900 border border-zinc-700 px-1.5 py-1 text-[12px] text-zinc-200"
              >
                <option value="">Sin bahía</option>
                {BAYS.map((b) => (
                  <option key={b} value={b}>
                    Bahía {b}
                  </option>
                ))}
              </select>
            )}
            {sh.role === 'operador' && !canManage && sh.bay && <span className="text-[11px] text-zinc-400">Bahía {sh.bay}</span>}
            <button
              onClick={() => report(toggleCheckIn(sh.id))}
              className={`px-2.5 py-1.5 rounded-lg text-[12px] font-bold ${sh.active ? 'bg-zinc-800 text-zinc-200' : 'bg-emerald-600 text-white'}`}
            >
              {sh.active ? 'Salida' : 'Entrada'}
            </button>
            {canManage &&
              fullTools &&
              (confirmRemove === sh.id ? (
                <button
                  onClick={() => {
                    report(removeStaff(sh.id));
                    setConfirmRemove(null);
                  }}
                  className="px-2 py-1.5 rounded-lg bg-red-600 text-white text-[11px] font-bold"
                >
                  Quitar
                </button>
              ) : (
                <button
                  onClick={() => setConfirmRemove(sh.id)}
                  aria-label={`Quitar a ${sh.staffName}`}
                  className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-500 hover:text-red-400"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              ))}
          </div>
        </div>
      ))}
    </div>
  );
};
