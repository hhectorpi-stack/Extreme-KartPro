import React from 'react';
import { Tabs } from '../../components/Tabs';
import { useApp } from '../../context/app-context';
import { STAGE_LABELS } from '../../data/catalog';
import { useTabs } from '../../hooks/useTabs';
import { formatBrl } from '../../services/currencyService';
import { pendingPayments } from '../../state/selectors';

const ROW = 'rounded-2xl bg-[#121216] border border-zinc-800 px-3.5 py-3 flex items-center justify-between gap-3';

/** Cobros: servicios y pedidos de tienda que faltan por pagar. */
export const CobrosTab: React.FC = () => {
  const { data, today, can, setPaymentBookingId, navigate, screens } = useApp();
  const [tab, setTab, slide] = useTabs(['servicios', 'tienda'] as const);
  const unpaid = pendingPayments(data.bookings, today);
  const orders = data.storeOrders.filter((o) => o.status === 'pendiente');
  const canConfirm = can('canConfirmPayments');

  return (
    <div className="space-y-3">
      <Tabs
        variant="sub"
        label="Cobros"
        tabs={[
          { id: 'servicios', label: 'Servicios', count: unpaid.length },
          { id: 'tienda', label: 'Tienda', count: orders.length },
        ]}
        active={tab}
        onChange={setTab}
      />
      <div key={tab} className={`space-y-2 ${slide}`}>
        {tab === 'servicios' ? (
          <>
            {unpaid.length === 0 && <p className="text-[13px] text-zinc-400 px-1 py-4 text-center">Todo cobrado.</p>}
            {unpaid.map((b) => (
              <div key={b.id} className={ROW}>
                <div className="min-w-0">
                  <div className="text-[13.5px] font-bold text-white truncate">{b.ownerName}</div>
                  <div className="text-[11.5px] text-zinc-400 truncate">
                    {b.plate} · {STAGE_LABELS[b.stage].short}
                  </div>
                  <div className="text-[14px] font-display font-bold text-amber-300 mt-0.5">{formatBrl(b.totalBrl)}</div>
                </div>
                {canConfirm ? (
                  <button
                    onClick={() => setPaymentBookingId(b.id)}
                    className="px-3 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[12.5px] font-bold shrink-0"
                  >
                    Confirmar pago
                  </button>
                ) : (
                  <span className="text-[11px] text-zinc-500 shrink-0">Lo confirma el admin</span>
                )}
              </div>
            ))}
            {unpaid.length > 0 && <p className="text-[11.5px] text-zinc-500 px-1 pt-1">Al confirmar el pago, el cliente recibe su sello.</p>}
          </>
        ) : (
          <>
            {orders.length === 0 && <p className="text-[13px] text-zinc-400 px-1 py-4 text-center">No hay pedidos por cobrar.</p>}
            {orders.map((o) => (
              <div key={o.id} className={ROW}>
                <div className="min-w-0">
                  <div className="text-[13.5px] font-bold text-white truncate">{o.customerName}</div>
                  <div className="text-[11.5px] text-zinc-400 truncate">{o.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}</div>
                </div>
                <span className="text-[14px] font-display font-bold text-amber-300 shrink-0">{formatBrl(o.totalBrl)}</span>
              </div>
            ))}
            {orders.length > 0 && screens.has('tienda') && (
              <button onClick={() => navigate('tienda')} className="w-full h-11 rounded-xl bg-zinc-900 border border-zinc-700 text-[13px] font-bold text-zinc-100">
                Cobrar en Tienda
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
};
