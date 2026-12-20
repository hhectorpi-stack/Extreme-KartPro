import React from 'react';
import { Tabs } from '../../components/Tabs';
import { useApp } from '../../context/app-context';
import { useTabs } from '../../hooks/useTabs';
import { pendingPayments } from '../../state/selectors';
import { CashTab } from '../operaciones/CashTab';
import { CobrosTab } from './CobrosTab';
import { ResumenTab } from './ResumenTab';

export type PanelTab = 'resumen' | 'cobros' | 'caja';

/**
 * Panel del personal: corto y partido en pestañas, según lo que el rol puede hacer. En la web, la
 * caja completa está en Operaciones; aquí solo sale en el teléfono.
 */
export const PanelScreen: React.FC = () => {
  const { data, can, today, webPanel } = useApp();
  const toCollect = pendingPayments(data.bookings, today).length + data.storeOrders.filter((o) => o.status === 'pendiente').length;
  const tabs: Array<{ id: PanelTab; label: string; count?: number }> = [
    { id: 'resumen', label: 'Resumen' },
    ...(can('canConfirmPayments') ? [{ id: 'cobros' as const, label: 'Cobros', count: toCollect }] : []),
    ...(can('canManageCash') && !webPanel ? [{ id: 'caja' as const, label: 'Caja' }] : []),
  ];
  const [tab, setTab, slide] = useTabs(tabs.map((t) => t.id));

  return (
    <div className="px-3.5 py-3.5 space-y-3.5">
      <div className="flex items-end justify-between gap-2 px-0.5">
        <h1 className="font-display font-bold text-[22px] text-white leading-tight">Panel</h1>
        <span className="text-[12px] text-zinc-400 pb-0.5 first-letter:uppercase">
          {new Date(`${today}T12:00:00`).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'short' })}
        </span>
      </div>
      {tabs.length > 1 && <Tabs tabs={tabs} active={tab} onChange={setTab} label="Panel" className={webPanel ? 'max-w-[420px]' : ''} />}
      <div key={tab} className={slide}>
        {tab === 'resumen' && <ResumenTab openTab={setTab} />}
        {tab === 'cobros' && <CobrosTab />}
        {tab === 'caja' && <CashTab />}
      </div>
    </div>
  );
};
