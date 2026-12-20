import React from 'react';
import { Tabs } from '../components/Tabs';
import { useApp } from '../context/app-context';
import { useTabs } from '../hooks/useTabs';
import { AlertsTab } from './operaciones/AlertsTab';
import { CashTab } from './operaciones/CashTab';
import { CouponsTab } from './operaciones/CouponsTab';
import { ShiftsTab } from './operaciones/ShiftsTab';

type OpsTab = 'caja' | 'cupones' | 'turnos' | 'alertas';

/**
 * Operaciones. En la web: caja, cupones, turnos y alertas. En el teléfono solo la asistencia: la caja
 * está en el Panel y los cupones y las alertas se manejan en la web.
 */
export const CashAndOpsScreen: React.FC = () => {
  const { can, fullTools } = useApp();
  const tabs: Array<{ id: OpsTab; label: string }> = [
    ...(fullTools && can('canManageCash') ? [{ id: 'caja' as const, label: 'Caja' }] : []),
    ...(fullTools && (can('canManageCash') || can('canManageCoupons')) ? [{ id: 'cupones' as const, label: 'Cupones' }] : []),
    { id: 'turnos', label: 'Turnos' },
    ...(can('canRunAlerts') ? [{ id: 'alertas' as const, label: 'Alertas' }] : []),
  ];
  const [tab, setTab, slide] = useTabs(tabs.map((t) => t.id));
  const several = tabs.length > 1;

  return (
    <div className="px-3.5 py-3.5 space-y-3.5">
      <div className="no-print">
        <h1 className="font-display font-bold text-[20px] text-white leading-tight">{several ? 'Operaciones' : 'Asistencia del personal'}</h1>
        <p className="text-[12px] text-zinc-400 mt-0.5">
          {several ? 'Caja, cupones, turnos del personal y alertas automáticas' : 'Entrada y salida del personal'}
        </p>
      </div>
      {several && <Tabs tabs={tabs} active={tab} onChange={setTab} label="Operaciones" className="no-print" />}
      <div key={tab} className={slide}>
        {tab === 'caja' && <CashTab />}
        {tab === 'cupones' && <CouponsTab />}
        {tab === 'turnos' && <ShiftsTab />}
        {tab === 'alertas' && <AlertsTab />}
      </div>
    </div>
  );
};
