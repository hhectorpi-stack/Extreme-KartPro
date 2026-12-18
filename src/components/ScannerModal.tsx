import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, ScanLine, Search } from 'lucide-react';
import { useApp } from '../context/app-context';
import { normalizePlate } from '../context/createActions';
import { STAGE_LABELS } from '../data/catalog';
import { useFlash } from '../hooks/useFlash';
import { checkDynamicCoupon, couponValueLabel, normalizeCode } from '../lib/coupons';
import { formatDateShort, formatDateTime } from '../lib/dates';
import { isValidClientId, normalizeClientId } from '../lib/ids';
import { STAMPS_PER_CARD } from '../lib/loyalty';
import { formatBrl } from '../services/currencyService';
import { findClientByPlate } from '../state/selectors';
import type { Booking, ClientRecord, DynamicCoupon, RewardCoupon } from '../types';
import { BTN_PRIMARY, INPUT } from './styles';
import { FlashMessage, Modal, PaymentBadge } from './ui';

/** API de lectura de códigos del navegador (Chrome/Android); no está en los tipos de TypeScript. */
interface DetectedCode {
  rawValue: string;
}
interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<DetectedCode[]>;
}
type BarcodeDetectorCtor = new (opts: { formats: string[] }) => BarcodeDetectorLike;

function getDetectorCtor(): BarcodeDetectorCtor | null {
  const ctor = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
  return typeof ctor === 'function' ? ctor : null;
}

type Lookup =
  | { kind: 'client'; client: ClientRecord; bookings: Booking[] }
  | { kind: 'badClientId'; code: string }
  | { kind: 'booking'; bookings: Booking[]; client: ClientRecord | null }
  | { kind: 'reward'; reward: RewardCoupon; client: ClientRecord | null }
  | { kind: 'coupon'; coupon: DynamicCoupon; problem: string | null }
  | { kind: 'none'; code: string };

export const ScannerModal: React.FC = () => {
  const { scannerOpen, setScannerOpen, data, today, can, markRewardUsed, setReceiptBookingId, navigate } = useApp();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraNote, setCameraNote] = useState('');
  const [code, setCode] = useState('');
  const [result, setResult] = useState<Lookup | null>(null);
  const { flash, report } = useFlash();

  const stopCamera = useCallback(() => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraOn(false);
  }, []);

  const lookup = useCallback(
    (raw: string): Lookup => {
      const value = raw.trim();
      const upper = normalizeCode(value);
      const asId = normalizeClientId(value);

      if (/^EKP\d{4}[A-Z]$/.test(asId)) {
        if (!isValidClientId(asId)) return { kind: 'badClientId', code: asId };
        const client = data.clients.find((c) => c.id === asId);
        if (client) {
          return { kind: 'client', client, bookings: data.bookings.filter((b) => b.clientId === client.id && b.stage !== 'entregado') };
        }
        return { kind: 'none', code: asId };
      }

      const reward = data.rewardCoupons.find((r) => r.code === upper);
      if (reward) return { kind: 'reward', reward, client: data.clients.find((c) => c.id === reward.clientId) ?? null };

      const coupon = data.dynamicCoupons.find((c) => c.code === upper);
      if (coupon) {
        const check = checkDynamicCoupon(data.dynamicCoupons, upper, { today, clientId: coupon.ownerClientId ?? null });
        return { kind: 'coupon', coupon, problem: check.ok ? null : check.error };
      }

      const byId = data.bookings.filter((b) => b.id === upper);
      if (byId.length > 0) {
        return { kind: 'booking', bookings: byId, client: data.clients.find((c) => c.id === byId[0].clientId) ?? null };
      }

      const plate = normalizePlate(value);
      const byPlate = data.bookings.filter((b) => b.plate === plate && b.stage !== 'entregado');
      if (byPlate.length > 0) return { kind: 'booking', bookings: byPlate, client: findClientByPlate(data.clients, plate) };
      const plateClient = findClientByPlate(data.clients, plate);
      if (plateClient) return { kind: 'client', client: plateClient, bookings: [] };

      return { kind: 'none', code: upper };
    },
    [data, today]
  );

  const handleCode = useCallback(
    (raw: string) => {
      if (!raw.trim()) return;
      setCode(raw.trim().toUpperCase());
      setResult(lookup(raw));
    },
    [lookup]
  );

  const startCamera = async () => {
    setCameraNote('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraNote('Este navegador no permite usar la cámara aquí (requiere https). Escribe el código.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      if (!videoRef.current) return;
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      setCameraOn(true);

      const Ctor = getDetectorCtor();
      if (!Ctor) {
        setCameraNote('Este navegador no lee códigos con la cámara. Escribe el código que ves.');
        return;
      }
      const detector = new Ctor({ formats: ['qr_code', 'code_128', 'code_39', 'ean_13'] });
      timerRef.current = window.setInterval(async () => {
        if (!videoRef.current || videoRef.current.readyState < 2) return;
        try {
          const found = await detector.detect(videoRef.current);
          if (found[0]?.rawValue) {
            handleCode(found[0].rawValue);
            stopCamera();
          }
        } catch {
          // fotograma sin código
        }
      }, 450);
    } catch {
      setCameraNote('No se pudo abrir la cámara (permiso denegado). Escribe el código.');
    }
  };

  useEffect(() => {
    if (!scannerOpen) {
      stopCamera();
      setResult(null);
      setCode('');
      setCameraNote('');
    }
  }, [scannerOpen, stopCamera]);

  useEffect(() => stopCamera, [stopCamera]);

  if (!scannerOpen || !can('canUseScanner')) return null;

  const renderBookings = (bookings: Booking[]) => (
    <ul className="space-y-1.5 mt-2">
      {bookings.map((b) => (
        <li key={b.id} className="rounded-xl bg-black/40 border border-zinc-800 px-3 py-2 text-[12px]">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono font-bold text-white">#{b.id}</span>
            <PaymentBadge paid={!!b.payment} />
          </div>
          <div className="text-zinc-300 mt-0.5">
            {b.serviceName} · {b.vehicleModel} <span className="font-mono">{b.plate}</span>
          </div>
          <div className="text-zinc-500">
            {STAGE_LABELS[b.stage].label}
            {b.bay ? ` · Bahía ${b.bay}` : ''} · {b.isWalkIn ? 'Sin cita' : `${formatDateShort(b.date)} ${b.timeSlot}`} · {formatBrl(b.totalBrl)}
          </div>
          <button
            onClick={() => {
              setScannerOpen(false);
              setReceiptBookingId(b.id);
            }}
            className="mt-1.5 text-[11.5px] font-bold text-red-300 hover:text-red-200"
          >
            Ver comprobante →
          </button>
        </li>
      ))}
    </ul>
  );

  const renderClient = (client: ClientRecord) => (
    <div className="rounded-xl bg-black/40 border border-zinc-800 px-3 py-2 text-[12px]">
      <div className="flex justify-between gap-2">
        <span className="font-bold text-white">{client.name}</span>
        <span className="font-mono text-zinc-300">{client.id}</span>
      </div>
      <div className="text-zinc-400 mt-0.5">
        Sellos {client.stamps}/{STAMPS_PER_CARD} · {client.freeWashesAvailable} lavado(s) gratis · {client.points} pts · {client.tier}
      </div>
      {client.balanceOwedBrl > 0 && <div className="text-amber-300 mt-0.5">Saldo pendiente: {formatBrl(client.balanceOwedBrl)}</div>}
    </div>
  );

  return (
    <Modal
      open
      onClose={() => setScannerOpen(false)}
      title="Escáner"
      subtitle="ID de miembro, placa, reserva, premio o cupón"
      icon={<ScanLine className="w-4 h-4 text-emerald-400" />}
    >
      <div className="space-y-3">
        <div className="relative h-44 rounded-2xl bg-black border border-red-500/35 overflow-hidden flex items-center justify-center">
          <video ref={videoRef} playsInline muted className={`w-full h-full object-cover ${cameraOn ? 'block' : 'hidden'}`} />
          {cameraOn ? (
            <button
              onClick={stopCamera}
              className="absolute bottom-2 right-2 px-2.5 py-1 rounded-lg bg-black/70 border border-zinc-700 text-[11px] font-bold text-zinc-200"
            >
              Apagar cámara
            </button>
          ) : (
            <div className="text-center p-4 space-y-2">
              <Camera className="w-8 h-8 text-zinc-600 mx-auto" />
              <button onClick={() => void startCamera()} className={`${BTN_PRIMARY} px-3.5 py-2 text-[12px]`}>
                Activar cámara
              </button>
            </div>
          )}
          <div className="pointer-events-none absolute inset-6 border-2 border-red-500/70 rounded-xl" />
        </div>

        {cameraNote && (
          <p className="text-[11.5px] text-amber-200 bg-amber-950/30 border border-amber-500/30 rounded-xl px-3 py-2">{cameraNote}</p>
        )}

        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            handleCode(code);
          }}
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <label htmlFor="scan-code" className="sr-only">Código</label>
            <input
              id="scan-code"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="EKP2408K, AB123CD, RSV-…, PRM-…"
              className={`${INPUT} pl-9 uppercase`}
              autoComplete="off"
            />
          </div>
          <button type="submit" className={`${BTN_PRIMARY} px-3.5 text-[12px]`}>
            Buscar
          </button>
        </form>

        {result && (
          <div className="space-y-2" aria-live="polite">
            {result.kind === 'client' && (
              <>
                {renderClient(result.client)}
                {result.bookings.length > 0 && renderBookings(result.bookings)}
                {can('canManageClients') && (
                  <button
                    onClick={() => {
                      setScannerOpen(false);
                      navigate('clientes');
                    }}
                    className="text-[11.5px] font-bold text-red-300"
                  >
                    Abrir directorio de clientes →
                  </button>
                )}
              </>
            )}
            {result.kind === 'badClientId' && (
              <p className="rounded-xl bg-red-950/40 border border-red-500/40 px-3 py-2 text-[12px] text-red-200">
                {result.code} no es un ID válido: la letra final no corresponde a los dígitos. Revisa que esté bien escrito.
              </p>
            )}
            {result.kind === 'booking' && (
              <>
                {result.client && renderClient(result.client)}
                {renderBookings(result.bookings)}
              </>
            )}
            {result.kind === 'reward' && (
              <div className="rounded-xl bg-black/40 border border-zinc-800 px-3 py-2 text-[12px] space-y-1">
                <div className="flex justify-between gap-2">
                  <span className="font-bold text-white">{result.reward.rewardTitle}</span>
                  <span className="font-mono text-zinc-300">{result.reward.code}</span>
                </div>
                <div className="text-zinc-400">
                  {result.client ? `${result.client.name} (${result.client.id})` : 'Cliente no encontrado'} · canjeado {formatDateTime(result.reward.redeemedAt)}
                </div>
                {result.reward.used ? (
                  <div className="text-amber-300 font-semibold">Ya entregado el {formatDateTime(result.reward.usedAt ?? result.reward.redeemedAt)}.</div>
                ) : (
                  <button
                    onClick={() => {
                      if (report(markRewardUsed(result.reward.code), 'Premio entregado. El código ya no se puede volver a usar.')) {
                        setResult(null);
                      }
                    }}
                    className={`${BTN_PRIMARY} w-full py-2 text-[12px] mt-1`}
                  >
                    Entregar premio
                  </button>
                )}
              </div>
            )}
            {result.kind === 'coupon' && (
              <div
                className={`rounded-xl border px-3 py-2 text-[12px] ${
                  result.problem ? 'bg-red-950/40 border-red-500/40 text-red-200' : 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                }`}
              >
                <div className="font-bold">
                  Cupón {result.coupon.code} · {couponValueLabel(result.coupon)}
                </div>
                <div>
                  {result.problem ??
                    `Vigente hasta ${formatDateShort(result.coupon.expiresAt)} · ${
                      result.coupon.maxUses === null ? 'usos ilimitados' : `${result.coupon.usedCount}/${result.coupon.maxUses} usos`
                    }. Se aplica al reservar.`}
                </div>
              </div>
            )}
            {result.kind === 'none' && (
              <p className="rounded-xl bg-zinc-900 border border-zinc-700 px-3 py-2 text-[12px] text-zinc-300">
                No se encontró nada con "{result.code}".
              </p>
            )}
          </div>
        )}
        <FlashMessage flash={flash} />
      </div>
    </Modal>
  );
};
