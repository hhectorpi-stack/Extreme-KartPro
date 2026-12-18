import React from 'react';
import { Download, Printer, ReceiptText, Share2 } from 'lucide-react';
import { useApp } from '../context/app-context';
import { ADDONS_CATALOG, STAGE_LABELS, paymentLabel, vehicleLabel } from '../data/catalog';
import { downloadFile } from '../lib/csv';
import { formatDateShort, formatDateTime } from '../lib/dates';
import { couponValueLabel } from '../lib/coupons';
import { formatBrl, formatUsd, formatVes } from '../services/currencyService';
import { bookingsForViewer } from '../state/selectors';
import { Modal, PaymentBadge } from './ui';

const Row: React.FC<{ label: string; value: React.ReactNode; strong?: boolean }> = ({ label, value, strong }) => (
  <div className="flex justify-between gap-3">
    <span className="text-zinc-500">{label}</span>
    <span className={`text-right ${strong ? 'font-bold text-white' : 'text-zinc-200'}`}>{value}</span>
  </div>
);

export const ReceiptModal: React.FC = () => {
  const { data, session, receiptBookingId, setReceiptBookingId } = useApp();
  // Solo se muestra si quien mira puede ver esa reserva.
  const booking = bookingsForViewer(data.bookings, session).find((b) => b.id === receiptBookingId);
  if (!booking) return null;

  const p = booking.pricing;
  const addons = ADDONS_CATALOG.filter((a) => booking.addonIds.includes(a.id));
  const paid = !!booking.payment;
  const method = paymentLabel(booking.payment?.method ?? booking.paymentMethod);
  const when = booking.isWalkIn ? `${formatDateShort(booking.date)} · llegada ${booking.timeSlot}` : `${formatDateShort(booking.date)} · ${booking.timeSlot}`;

  const lines = [
    'EXTREME KART PRO — AUTOLAVADO',
    'De la mano de Dios',
    '------------------------------',
    `${paid ? 'Recibo' : 'Comprobante de reserva'}: #${booking.id}`,
    `Fecha: ${when}`,
    `Cliente: ${booking.ownerName}${booking.clientId ? ` (${booking.clientId})` : ''}`,
    `Vehículo: ${booking.vehicleModel} (${booking.plate}) · ${vehicleLabel(booking.vehicleType)}`,
    `Servicio: ${booking.serviceName} ${formatBrl(p.baseBrl)}`,
    ...addons.map((a) => `  + ${a.name}`),
    p.freeWashDiscountBrl > 0 ? `Lavado gratis: -${formatBrl(p.freeWashDiscountBrl)}` : '',
    p.birthdayDiscountBrl > 0 ? `Cumpleaños ${p.birthdayPercent}%: -${formatBrl(p.birthdayDiscountBrl)}` : '',
    p.coupon ? `Cupón ${p.coupon.code}: -${formatBrl(p.couponDiscountBrl)}` : '',
    `Estado: ${STAGE_LABELS[booking.stage].label}`,
    paid ? `Pagado: ${method} · ${formatDateTime(booking.payment!.paidAt)}` : `Pago pendiente (preferido: ${method})`,
    '------------------------------',
    `Total R$: ${formatBrl(booking.totalBrl)}`,
    `Total $:  ${formatUsd(booking.totalUsd)}`,
    `Total Bs: ${formatVes(booking.totalVes)}`,
    '------------------------------',
    '¡Gracias por tu preferencia!',
  ].filter(Boolean);
  const text = lines.join('\n');

  return (
    <Modal
      open
      onClose={() => setReceiptBookingId(null)}
      title={paid ? 'Recibo' : 'Comprobante de reserva'}
      subtitle={`#${booking.id}`}
      icon={<ReceiptText className="w-4 h-4 text-red-400" />}
      footer={
        <div className="grid grid-cols-3 gap-2 no-print">
          <button
            onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer')}
            className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[12px] font-bold flex flex-col items-center gap-1"
          >
            <Share2 className="w-4 h-4" />
            WhatsApp
          </button>
          <button
            onClick={() => downloadFile(`Recibo-${booking.id}.txt`, `\uFEFF${text}`, 'text/plain;charset=utf-8')}
            className="py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-[12px] font-bold flex flex-col items-center gap-1"
          >
            <Download className="w-4 h-4" />
            Descargar
          </button>
          <button
            onClick={() => window.print()}
            className="py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-[12px] font-bold flex flex-col items-center gap-1"
          >
            <Printer className="w-4 h-4" />
            Imprimir
          </button>
        </div>
      }
    >
      <div className="print-area rounded-2xl bg-black/50 border border-dashed border-zinc-700 p-3.5 space-y-2 text-[12px]">
        <div className="flex items-center justify-between">
          <div className="font-display font-bold italic text-[14px] text-white">
            EXTREME KART <span className="text-red-500">PRO</span>
          </div>
          <PaymentBadge paid={paid} />
        </div>
        <Row label="Cliente" value={booking.ownerName} strong />
        {booking.clientId && <Row label="ID de miembro" value={<span className="font-mono">{booking.clientId}</span>} />}
        <Row label="Vehículo" value={`${booking.vehicleModel} · ${vehicleLabel(booking.vehicleType)}`} />
        <Row label="Placa" value={<span className="font-mono font-bold text-red-400">{booking.plate}</span>} />
        <Row label="Fecha" value={when} />
        <Row label="Estado" value={STAGE_LABELS[booking.stage].label} />

        <div className="pt-2 border-t border-zinc-800 space-y-1.5">
          <Row label={booking.serviceName} value={formatBrl(p.baseBrl)} />
          {addons.map((a) => (
            <Row key={a.id} label={`+ ${a.name}`} value={formatBrl(a.priceBrl)} />
          ))}
          {p.freeWashDiscountBrl > 0 && <Row label="Lavado gratis" value={<span className="text-emerald-300">-{formatBrl(p.freeWashDiscountBrl)}</span>} />}
          {p.birthdayDiscountBrl > 0 && (
            <Row label={`Cumpleaños ${p.birthdayPercent}%`} value={<span className="text-emerald-300">-{formatBrl(p.birthdayDiscountBrl)}</span>} />
          )}
          {p.coupon && (
            <Row
              label={`Cupón ${p.coupon.code} (${couponValueLabel(p.coupon)})`}
              value={<span className="text-emerald-300">-{formatBrl(p.couponDiscountBrl)}</span>}
            />
          )}
        </div>

        <div className="pt-2 border-t border-zinc-800">
          <Row
            label={paid ? 'Pagado con' : 'Pago preferido'}
            value={paid ? `${method} · ${formatDateTime(booking.payment!.paidAt)}` : method}
          />
          {booking.payment?.stampAwarded && <Row label="Fidelidad" value={<span className="text-red-300">+1 sello</span>} />}
        </div>

        <div className="pt-2 border-t border-zinc-800 grid grid-cols-3 gap-1.5 text-center">
          <div className="rounded-lg bg-zinc-900 p-1.5">
            <div className="text-[10.5px] text-zinc-500">R$</div>
            <div className="font-display font-bold text-[13px] text-white">{formatBrl(booking.totalBrl)}</div>
          </div>
          <div className="rounded-lg bg-zinc-900 p-1.5">
            <div className="text-[10.5px] text-zinc-500">$</div>
            <div className="font-display font-bold text-[13px] text-emerald-400">{formatUsd(booking.totalUsd)}</div>
          </div>
          <div className="rounded-lg bg-zinc-900 p-1.5">
            <div className="text-[10.5px] text-zinc-500">Bs.</div>
            <div className="font-display font-bold text-[13px] text-red-400">{formatVes(booking.totalVes)}</div>
          </div>
        </div>
        <p className="text-[10.5px] text-zinc-500 text-center pt-1">Montos en $ y Bs. con la tasa del momento de la reserva.</p>
      </div>
    </Modal>
  );
};
