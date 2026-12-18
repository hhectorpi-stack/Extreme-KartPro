import React, { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, QrCode, Search, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const QrScannerModal: React.FC = () => {
  const {
    qrModalOpen,
    setQrModalOpen,
    bookings,
    coupons,
    dynamicCoupons,
    addStamp,
    setBookingStage,
    incrementCouponUse,
  } = useApp();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [manualCode, setManualCode] = useState('');
  const [resultMsg, setResultMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const stopCamera = () => {
    const stream = videoRef.current?.srcObject as MediaStream | null;
    stream?.getTracks().forEach((t) => t.stop());
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraActive(false);
  };

  useEffect(() => {
    if (!qrModalOpen) {
      stopCamera();
      setResultMsg(null);
      setCameraError('');
    }
    return () => stopCamera();
  }, [qrModalOpen]);

  const startCamera = async () => {
    setCameraError('');
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Este navegador no permite cámara aquí. Usa la búsqueda manual.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setCameraActive(true);
      }
    } catch {
      setCameraError('No se pudo abrir la cámara (permiso denegado). Ingresa el código abajo.');
    }
  };

  const handleValidate = (raw: string) => {
    const code = raw.trim().toUpperCase();
    if (!code) return;

    const dyn = dynamicCoupons.find((c) => c.code === code);
    if (dyn) {
      const today = new Date().toISOString().slice(0, 10);
      if (!dyn.active) {
        setResultMsg({ ok: false, text: `El cupón ${dyn.code} está pausado o agotado.` });
        return;
      }
      if (dyn.expiresAt && dyn.expiresAt < today) {
        setResultMsg({ ok: false, text: `El cupón ${dyn.code} venció el ${dyn.expiresAt}.` });
        return;
      }
      if (dyn.maxUses !== null && dyn.usedCount >= dyn.maxUses) {
        setResultMsg({ ok: false, text: `El cupón ${dyn.code} alcanzó su límite de uso (${dyn.maxUses}).` });
        return;
      }
      incrementCouponUse(dyn.code);
      const scopeTxt = dyn.serviceScope === 'all' ? 'Todos los servicios' : dyn.serviceName || 'Servicio específico';
      setResultMsg({
        ok: true,
        text: `Cupón válido: ${dyn.code} (${dyn.discountType === 'percent' ? `${dyn.value}%` : `R$ ${dyn.value}`} OFF · ${scopeTxt}).`,
      });
      return;
    }

    const rewardCp = coupons.find((c) => c.code === code);
    if (rewardCp) {
      setResultMsg({ ok: true, text: `Cupón de premio válido: ${rewardCp.rewardTitle} (${rewardCp.code}).` });
      return;
    }

    const bk = bookings.find((b) => b.plate.toUpperCase() === code || b.id.toUpperCase() === code);
    if (bk) {
      setBookingStage(bk.id, 'listo');
      setResultMsg({ ok: true, text: `Turno ${bk.id} (${bk.plate}) localizado y marcado como ¡Listo!` });
      return;
    }

    if (code === 'SELLO' || code.startsWith('CLI-')) {
      addStamp(`QR escaneado (${code})`);
      setResultMsg({ ok: true, text: `¡Sello de fidelidad acreditado al código ${code}!` });
      return;
    }

    setResultMsg({ ok: false, text: `No se encontró el cupón, placa ni orden "${code}".` });
  };

  if (!qrModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-[380px] rounded-3xl bg-[#111115] border border-zinc-800 overflow-hidden shadow-2xl">
        <div className="px-4 py-3.5 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <QrCode className="w-4 h-4 text-red-400" />
            <h2 className="font-display font-bold text-[15px] text-white">Escáner QR / Placa</h2>
          </div>
          <button
            onClick={() => setQrModalOpen(false)}
            className="h-8 w-8 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          {/* Vista de cámara */}
          <div className="relative h-44 rounded-2xl bg-black border border-red-500/35 overflow-hidden flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
            />
            {!cameraActive && (
              <div className="text-center p-4 space-y-2">
                <Camera className="w-8 h-8 text-zinc-600 mx-auto" />
                <button
                  onClick={() => void startCamera()}
                  className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-[11.5px] font-bold"
                >
                  Activar cámara
                </button>
              </div>
            )}
            <div className="pointer-events-none absolute inset-6 border-2 border-red-500/70 rounded-xl" />
          </div>

          {cameraError && (
            <p className="text-[10.5px] text-amber-300 bg-amber-950/30 border border-amber-500/30 rounded-xl px-3 py-2">
              {cameraError}
            </p>
          )}

          {/* Ingreso manual rápido */}
          <div className="space-y-2">
            <div className="text-[10.5px] text-zinc-400">
              Validar cupón (`EXTREME10`, `EKP-XXXX`), placa o sumar sello (`SELLO`):
            </div>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleValidate(manualCode);
                  }}
                  placeholder="Ej. EXTREME10 o AB123CD"
                  className="w-full rounded-xl bg-black/60 border border-zinc-700 pl-8 pr-2.5 py-2 text-[12px] uppercase text-white"
                />
              </div>
              <button
                onClick={() => handleValidate(manualCode)}
                className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-[11.5px] font-bold"
              >
                Validar
              </button>
            </div>
          </div>

          {resultMsg && (
            <div
              className={`rounded-xl px-3 py-2 text-[11.5px] font-semibold border flex items-start gap-2 ${
                resultMsg.ok
                  ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                  : 'bg-red-950/40 border-red-500/40 text-red-200'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{resultMsg.text}</span>
            </div>
          )}

          <button
            onClick={() => {
              addStamp('Escaneo QR en recepción');
              setResultMsg({ ok: true, text: 'Sello +1 y +35 pts acreditados.' });
            }}
            className="w-full py-2 rounded-xl bg-zinc-900 border border-zinc-700 hover:border-red-500/40 text-zinc-200 text-[11.5px] font-bold"
          >
            + Sumar sello rápido de fidelidad
          </button>
        </div>
      </div>
    </div>
  );
};
