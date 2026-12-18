import React, { useState } from 'react';
import { BadgeCheck, Stamp } from 'lucide-react';
import { useApp } from '../context/app-context';
import { STAGE_LABELS } from '../data/catalog';
import { useFlash } from '../hooks/useFlash';
import { STAMPS_PER_CARD } from '../lib/loyalty';
import { formatBrl, formatUsd, formatVes } from '../services/currencyService';
import type { PaymentMethod } from '../types';
import { PaymentMethodPicker } from './PaymentMethodPicker';
import { BTN_PRIMARY, BTN_SECONDARY } from './styles';
import { FlashMessage, Modal } from './ui';

/**
 * Confirmación de pago de un servicio (solo Admin).
 * Es el único momento en que se suma un sello a la tarjeta del cliente.
 */
export const ConfirmPaymentModal: React.FC = () => {
  const { data, paymentBookingId, setPaymentBookingId, confirmPayment, can } = useApp();
  const booking = data.bookings.find((b) => b.id === paymentBookingId);
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const { flash, report } = useFlash();

  if (!booking || !can('canConfirmPayments')) return null;

  const client = data.clients.find((c) => c.id === booking.clientId);
  const chosen = method ?? booking.paymentMethod;
  const willStamp = !!client && booking.totalBrl > 0;
  const close = () => {
    setPaymentBookingId(null);
    setMethod(null);
    setDone(null);
  };

  const confirm = () => {
    const res = confirmPayment(booking.id, chosen);
    if (!report(res)) return;
    if (res.ok && res.stampAwarded && client) {
      // `client` es la ficha de antes de confirmar: el sello nuevo es el siguiente.
      setDone(
        res.completedCard
          ? `¡${client.name} completó su tarjeta! Ganó 1 lavado gratis.`
          : `Pago confirmado. ${client.name} ya tiene ${client.stamps + 1}/${STAMPS_PER_CARD} sellos.`
      );
    } else {
      setDone('Pago confirmado y registrado en caja.');
    }
  };

  return (
    <Modal
      open
      onClose={close}
      title={done ? 'Pago confirmado' : 'Confirmar pago'}
      subtitle={`#${booking.id} · ${booking.ownerName}`}
      icon={<BadgeCheck className="w-4 h-4 text-emerald-400" />}
      footer={
        done ? (
          <button onClick={close} className={`${BTN_PRIMARY} w-full py-2.5`}>
            Listo
          </button>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <button onClick={close} className={`${BTN_SECONDARY} py-2.5 text-[13px]`}>
              Cancelar
            </button>
            <button onClick={confirm} className={`${BTN_PRIMARY} py-2.5 text-[13px]`}>
              Confirmar {formatBrl(booking.totalBrl)}
            </button>
          </div>
        )
      }
    >
      {done ? (
        <div className="text-center py-4">
          <div className="mx-auto h-14 w-14 rounded-full bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center">
            <BadgeCheck className="w-7 h-7 text-emerald-400" />
          </div>
          <p className="mt-3 text-[14px] font-semibold text-white">{done}</p>
          {willStamp && <p className="mt-1 text-[12px] text-zinc-400">El cliente verá el sello estamparse al abrir su tarjeta.</p>}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="rounded-2xl bg-black/40 border border-zinc-800 p-3 text-[12.5px] space-y-1">
            <div className="flex justify-between gap-2">
              <span className="text-zinc-500">Servicio</span>
              <span className="text-white font-semibold text-right">{booking.serviceName}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-zinc-500">Vehículo</span>
              <span className="text-zinc-200">
                {booking.vehicleModel} · <span className="font-mono">{booking.plate}</span>
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-zinc-500">Estado</span>
              <span className="text-zinc-200">{STAGE_LABELS[booking.stage].label}</span>
            </div>
            <div className="pt-2 mt-1 border-t border-zinc-800 flex justify-between items-end">
              <span className="text-zinc-500">Total</span>
              <span className="text-right">
                <span className="block font-display font-bold text-[18px] text-white">{formatBrl(booking.totalBrl)}</span>
                <span className="block text-[11px] text-zinc-400">
                  {formatUsd(booking.totalUsd)} · {formatVes(booking.totalVes)}
                </span>
              </span>
            </div>
          </div>

          <div
            className={`rounded-xl border px-3 py-2 text-[12px] flex items-start gap-2 ${
              willStamp ? 'bg-red-600/10 border-red-500/40 text-red-100' : 'bg-zinc-900 border-zinc-700 text-zinc-300'
            }`}
          >
            <Stamp className="w-4 h-4 shrink-0 mt-px" />
            <span>
              {willStamp
                ? `Al confirmar se suma 1 sello a la tarjeta de ${client!.name} (${client!.id}).`
                : !client
                  ? 'Cliente sin registro: el pago entra a caja pero no suma sello.'
                  : 'Total R$ 0 (lavado gratis): no suma sello.'}
            </span>
          </div>

          <PaymentMethodPicker value={chosen} onChange={setMethod} label="¿Cómo pagó?" />
          <FlashMessage flash={flash} />
        </div>
      )}
    </Modal>
  );
};
