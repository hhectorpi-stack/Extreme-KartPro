import React, { useMemo, useState } from 'react';
import { Archive, CheckCircle2, ChevronDown, Download, Printer, Wallet } from 'lucide-react';
import { CARD, SECTION_TITLE } from '../../components/styles';
import { EmptyState, FlashMessage } from '../../components/ui';
import { useApp } from '../../context/app-context';
import { paymentLabel } from '../../data/catalog';
import { useFlash } from '../../hooks/useFlash';
import { downloadFile, toCsv } from '../../lib/csv';
import { formatDateTime } from '../../lib/dates';
import { formatBrl } from '../../services/currencyService';
import { summarizeCash } from '../../state/selectors';
import type { CashTransaction, PaymentMethod } from '../../types';

const TX_TYPE_LABEL: Record<CashTransaction['type'], string> = {
  servicio: 'Servicios',
  tienda: 'Tienda',
  abono: 'Abonos de deuda',
};

function exportTransactions(txs: CashTransaction[], filename: string) {
  const csv = toCsv(
    ['ID', 'Fecha y hora', 'Tipo', 'Concepto', 'Cliente', 'Método', 'Cobró', 'Monto BRL', 'Referencia'],
    txs.map((t) => [
      t.id,
      formatDateTime(t.timestamp),
      TX_TYPE_LABEL[t.type],
      t.concept,
      t.clientName,
      paymentLabel(t.paymentMethod),
      t.operatorName,
      t.amountBrl.toFixed(2),
      t.refId ?? '',
    ])
  );
  downloadFile(filename, csv, 'text/csv;charset=utf-8');
}

/** Caja abierta: total, cierre y movimientos. Exportar, imprimir y los cierres anteriores son de la web. */
export const CashTab: React.FC = () => {
  const { data, today, closeCash, fullTools } = useApp();
  const { flash, report } = useFlash();
  const [confirmClose, setConfirmClose] = useState(false);
  const [openClosure, setOpenClosure] = useState<string | null>(null);
  const txs = data.cashTransactions;
  const summary = useMemo(() => summarizeCash(txs), [txs]);

  const byOperator = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of txs) map.set(t.operatorName, (map.get(t.operatorName) ?? 0) + t.amountBrl);
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [txs]);

  return (
    <div className="space-y-3 print-area">
      <div className="carbon-surface rounded-2xl border border-red-500/35 p-4 space-y-2.5" data-tour="cash-summary">
        <div className="text-[11px] font-bold uppercase tracking-widest text-red-400">Caja abierta</div>
        <div className="font-display font-bold text-[26px] text-white leading-none">{formatBrl(summary.totalBrl)}</div>
        <div className="flex flex-wrap gap-2 text-[12px] text-zinc-300">
          <span className="text-zinc-400">{summary.count} movimiento{summary.count === 1 ? '' : 's'}</span>
        </div>
        <p className="text-[11.5px] text-zinc-400">Solo suma dinero realmente cobrado: pagos confirmados, ventas de tienda y abonos.</p>

        {confirmClose ? (
          <div className="rounded-xl bg-black/40 border border-red-500/40 p-2.5 space-y-2 no-print">
            <p className="text-[12px] text-zinc-200">
              ¿Cerrar la caja con {formatBrl(summary.totalBrl)}? Los movimientos pasan al historial y la caja queda en cero.
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => {
                  if (report(closeCash(), 'Caja cerrada y archivada.')) setConfirmClose(false);
                }}
                className="py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[12px] font-bold"
              >
                Sí, cerrar caja
              </button>
              <button onClick={() => setConfirmClose(false)} className="py-2 rounded-lg bg-zinc-800 text-zinc-200 text-[12px] font-bold">
                Volver
              </button>
            </div>
          </div>
        ) : (
          <div className={`grid ${fullTools ? 'grid-cols-3' : 'grid-cols-1'} gap-1.5 pt-1 no-print`}>
            <button
              onClick={() => setConfirmClose(true)}
              disabled={txs.length === 0}
              className="py-2 rounded-xl bg-red-600 hover:bg-red-500 disabled:bg-zinc-800 disabled:text-zinc-500 text-white text-[12px] font-bold flex items-center justify-center gap-1"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {fullTools ? 'Cerrar' : 'Cerrar caja'}
            </button>
            {fullTools && (
              <>
                <button
                  onClick={() => exportTransactions(txs, `caja-abierta-${today}.csv`)}
                  disabled={txs.length === 0}
                  className="py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 text-zinc-200 text-[12px] font-bold flex items-center justify-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  CSV
                </button>
                <button
                  onClick={() => window.print()}
                  className="py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[12px] font-bold flex items-center justify-center gap-1"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Imprimir
                </button>
              </>
            )}
          </div>
        )}
        <FlashMessage flash={flash} />
      </div>

      {summary.count > 0 && (
        <div className="grid grid-cols-2 gap-2">
          <section className={`${CARD} p-3 space-y-1.5`}>
            <h2 className={SECTION_TITLE}>Por método</h2>
            {(Object.entries(summary.byMethod) as Array<[PaymentMethod, number]>).map(([m, sum]) => (
              <div key={m} className="flex justify-between gap-2 text-[12px]">
                <span className="text-zinc-300 truncate">{paymentLabel(m)}</span>
                <span className="font-display font-bold text-white whitespace-nowrap">{formatBrl(sum)}</span>
              </div>
            ))}
          </section>
          <section className={`${CARD} p-3 space-y-1.5`}>
            <h2 className={SECTION_TITLE}>Por tipo</h2>
            {(Object.keys(TX_TYPE_LABEL) as Array<CashTransaction['type']>).map((t) => (
              <div key={t} className="flex justify-between gap-2 text-[12px]">
                <span className="text-zinc-300">{TX_TYPE_LABEL[t]}</span>
                <span className="font-display font-bold text-white whitespace-nowrap">{formatBrl(summary.byType[t])}</span>
              </div>
            ))}
            <h2 className={`${SECTION_TITLE} pt-1`}>Por persona</h2>
            {byOperator.map(([name, sum]) => (
              <div key={name} className="flex justify-between gap-2 text-[12px]">
                <span className="text-zinc-300 truncate">{name}</span>
                <span className="font-display font-bold text-emerald-400 whitespace-nowrap">{formatBrl(sum)}</span>
              </div>
            ))}
          </section>
        </div>
      )}

      <section className="space-y-1.5">
        <h2 className={SECTION_TITLE}>Movimientos</h2>
        {txs.length === 0 ? (
          <EmptyState icon={<Wallet className="w-8 h-8" />} title="Sin movimientos en la caja abierta" />
        ) : (
          txs.slice(0, 40).map((t) => (
            <div key={t.id} className="rounded-xl bg-[#121216] border border-zinc-800 px-3 py-2 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[12.5px] font-bold text-white truncate">{t.concept}</div>
                <div className="text-[11px] text-zinc-400 truncate">
                  {t.clientName} · {paymentLabel(t.paymentMethod)} · {formatDateTime(t.timestamp)}
                </div>
              </div>
              <span className="text-[12.5px] font-display font-bold text-emerald-400 shrink-0">{formatBrl(t.amountBrl)}</span>
            </div>
          ))
        )}
      </section>

      {fullTools && data.cashClosures.length > 0 && (
        <section className="space-y-1.5 no-print">
          <h2 className={SECTION_TITLE}>Cierres anteriores</h2>
          {data.cashClosures.map((c) => {
            const open = openClosure === c.id;
            return (
              <div key={c.id} className="rounded-xl bg-[#121216] border border-zinc-800">
                <button
                  onClick={() => setOpenClosure(open ? null : c.id)}
                  aria-expanded={open}
                  className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Archive className="w-4 h-4 text-zinc-500 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-bold text-white">{formatDateTime(c.closedAt)}</div>
                      <div className="text-[11px] text-zinc-400 truncate">
                        {c.count} mov. · cerró {c.closedBy}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[12.5px] font-display font-bold text-white">{formatBrl(c.totalBrl)}</span>
                    <ChevronDown className={`w-4 h-4 text-zinc-500 transition-transform ${open ? 'rotate-180' : ''}`} />
                  </div>
                </button>
                {open && (
                  <div className="px-3 pb-3 space-y-1.5 border-t border-zinc-800/80 pt-2">
                    {(Object.entries(c.byMethod) as Array<[PaymentMethod, number]>).map(([m, sum]) => (
                      <div key={m} className="flex justify-between text-[12px]">
                        <span className="text-zinc-400">{paymentLabel(m)}</span>
                        <span className="text-white font-semibold">{formatBrl(sum)}</span>
                      </div>
                    ))}
                    <button
                      onClick={() => exportTransactions(c.transactions, `cierre-${c.closedAt.slice(0, 10)}-${c.id.slice(-4)}.csv`)}
                      className="w-full mt-1 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-200 text-[12px] font-bold flex items-center justify-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" /> Exportar CSV
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
};
