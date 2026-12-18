import React from 'react';
import { Download, Printer, Share2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PAYMENT_METHODS, STAGE_LABELS } from '../data/catalog';
import { formatBrl, formatUsd, formatVes } from '../services/currencyService';

export const ReceiptModal: React.FC = () => {
  const { bookings, receiptBookingId, setReceiptBookingId } = useApp();

  const booking = bookings.find((b) => b.id === receiptBookingId);
  if (!booking) return null;

  const paymentLabel = PAYMENT_METHODS.find((p) => p.id === booking.paymentMethod)?.label || booking.paymentMethod;
  const receiptText = [
    'EXTREME KART PRO — AUTOLAVADO',
    'De la mano de Dios',
    '------------------------------',
    `Recibo: #${booking.id}`,
    `Fecha: ${booking.date} ${booking.timeSlot}`,
    `Cliente: ${booking.ownerName || 'Cliente'}`,
    `Vehículo: ${booking.vehicleModel} (${booking.plate})`,
    `Servicio: ${booking.serviceName}`,
    `Estado: ${STAGE_LABELS[booking.stage].label}`,
    `Pago: ${paymentLabel}`,
    '------------------------------',
    `Total R$: ${formatBrl(booking.totalBrl)}`,
    `Total $:  ${formatUsd(booking.totalUsd)}`,
    `Total Bs: ${formatVes(booking.totalVes)}`,
    '------------------------------',
    '¡Gracias por tu preferencia!',
  ].join('\n');

  const handleDownload = () => {
    const blob = new Blob([receiptText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Recibo-${booking.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleWhatsApp = () => {
    window.open(`https://wa.me/?text=${encodeURIComponent(receiptText)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-[370px] rounded-3xl bg-[#111115] border border-zinc-800 shadow-2xl overflow-hidden">
        <div className="carbon-surface px-4 py-3.5 border-b border-zinc-800 flex items-center justify-between">
          <div>
            <div className="font-display font-bold italic text-[14px] text-white">
              EXTREME KART <span className="text-red-500">PRO</span>
            </div>
            <div className="text-[10px] text-zinc-400">Recibo Digital · #{booking.id}</div>
          </div>
          <button
            onClick={() => setReceiptBookingId(null)}
            className="h-8 w-8 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="rounded-2xl bg-black/50 border border-dashed border-zinc-700 p-3.5 space-y-2 text-[11.5px]">
            <div className="flex justify-between">
              <span className="text-zinc-500">Cliente</span>
              <span className="font-semibold text-white">{booking.ownerName || 'Cliente'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Vehículo</span>
              <span className="font-semibold text-white">{booking.vehicleModel}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Placa</span>
              <span className="font-mono font-bold text-red-400">{booking.plate}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Servicio</span>
              <span className="font-semibold text-white text-right">{booking.serviceName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Fecha / Turno</span>
              <span className="text-zinc-200">{booking.date} · {booking.timeSlot}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Método</span>
              <span className="text-zinc-200">{paymentLabel}</span>
            </div>
            <div className="pt-2 border-t border-zinc-800 grid grid-cols-3 gap-1.5 text-center">
              <div className="rounded-lg bg-zinc-900 p-1.5">
                <div className="text-[9px] text-zinc-500">R$</div>
                <div className="font-display font-bold text-[12px] text-white">{formatBrl(booking.totalBrl)}</div>
              </div>
              <div className="rounded-lg bg-zinc-900 p-1.5">
                <div className="text-[9px] text-zinc-500">$</div>
                <div className="font-display font-bold text-[12px] text-emerald-400">{formatUsd(booking.totalUsd)}</div>
              </div>
              <div className="rounded-lg bg-zinc-900 p-1.5">
                <div className="text-[9px] text-zinc-500">Bs.</div>
                <div className="font-display font-bold text-[12px] text-red-400">{formatVes(booking.totalVes)}</div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={handleWhatsApp}
              className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex flex-col items-center gap-1"
            >
              <Share2 className="w-4 h-4" />
              WhatsApp
            </button>
            <button
              onClick={handleDownload}
              className="py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-[11px] font-bold flex flex-col items-center gap-1"
            >
              <Download className="w-4 h-4" />
              Descargar
            </button>
            <button
              onClick={() => window.print()}
              className="py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-[11px] font-bold flex flex-col items-center gap-1"
            >
              <Printer className="w-4 h-4" />
              Imprimir
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
