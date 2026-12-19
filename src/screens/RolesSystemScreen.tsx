import React, { useMemo, useState } from 'react';
import { Activity, Check, Database, Download, KeyRound, RefreshCw, RotateCcw, Shield, Terminal, Upload, X } from 'lucide-react';
import { BTN_PRIMARY, INPUT } from '../components/styles';
import { FlashMessage } from '../components/ui';
import { useApp } from '../context/app-context';
import { PERMISSION_LABELS, ROLE_CONFIGS, ROLE_ORDER } from '../data/roles';
import { useFlash } from '../hooks/useFlash';
import { usePinStatus } from '../hooks/usePinStatus';
import { downloadFile } from '../lib/csv';
import { STAFF_ROLES } from '../lib/pins';
import type { StaffRole } from '../types';

// ───────────── PIN del personal ─────────────

const PinManager: React.FC = () => {
  const { role, setRolePin, server } = useApp();
  const isAdmin = role === 'admin';
  const { status, error, reload } = usePinStatus();
  const [editing, setEditing] = useState<StaffRole | null>(null);
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const { flash, report } = useFlash();

  return (
    <section className="rounded-2xl bg-[#121216] border border-zinc-800 p-3.5 space-y-2.5">
      <div className="flex items-center gap-2">
        <KeyRound className="w-4 h-4 text-amber-300" />
        <h2 className="text-[13.5px] font-bold text-white">PIN de acceso del personal</h2>
      </div>
      <p className="text-[12px] text-zinc-400">
        {isAdmin
          ? server.enabled
            ? 'Asigna o cambia el PIN de cada rol. Se guarda cifrado en el servidor y sirve en cualquier teléfono.'
            : 'Asigna o cambia el PIN de cada rol. Se guarda cifrado en este dispositivo.'
          : 'Solo el administrador asigna o cambia PIN.'}
      </p>
      <div className="space-y-1.5">
        {STAFF_ROLES.map((r) => (
          <div key={r} className="rounded-xl bg-black/35 border border-zinc-800 px-2.5 py-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className={`px-1.5 py-0.5 rounded text-[10.5px] font-bold uppercase border ${ROLE_CONFIGS[r].badgeClass}`}>
                  {ROLE_CONFIGS[r].shortLabel}
                </span>
                <span className={`text-[12px] ${!status ? 'text-zinc-500' : status[r] ? 'text-emerald-300' : 'text-amber-300'}`}>
                  {!status ? 'Consultando…' : status[r] ? 'PIN asignado' : 'Sin PIN (no puede entrar)'}
                </span>
              </div>
              {isAdmin && editing !== r && (
                <button
                  onClick={() => {
                    setEditing(r);
                    setPin('');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[12px] font-bold shrink-0"
                >
                  {status?.[r] ? 'Cambiar' : 'Asignar'}
                </button>
              )}
            </div>
            {isAdmin && editing === r && (
              <form
                className="flex items-center gap-1.5 mt-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (busy) return;
                  setBusy(true);
                  const res = await setRolePin(r, pin).finally(() => setBusy(false));
                  if (report(res, `PIN de ${ROLE_CONFIGS[r].label} guardado.`)) {
                    reload();
                    setEditing(null);
                    setPin('');
                  }
                }}
              >
                <input
                  aria-label={`Nuevo PIN para ${ROLE_CONFIGS[r].label}`}
                  type="password"
                  inputMode="numeric"
                  autoComplete="new-password"
                  maxLength={8}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="4 a 8 dígitos"
                  className={`${INPUT} flex-1`}
                  autoFocus
                />
                <button type="submit" disabled={busy} className={`${BTN_PRIMARY} px-3 py-2 text-[12px]`}>
                  Guardar
                </button>
                <button type="button" onClick={() => setEditing(null)} className="px-2.5 py-2 rounded-xl bg-zinc-800 text-zinc-300 text-[12px] font-bold">
                  Cancelar
                </button>
              </form>
            )}
          </div>
        ))}
      </div>
      {error && <p className="text-[12px] text-amber-300">{error}</p>}
      <FlashMessage flash={flash} />
    </section>
  );
};

// ───────────── Datos del negocio ─────────────

const DataModeSection: React.FC = () => {
  const { data, setDemoMode, resetBusinessData } = useApp();
  const [confirm, setConfirm] = useState<'mode' | 'reset' | null>(null);
  const { flash, report } = useFlash();
  const demo = data.demoMode;

  return (
    <section className={`rounded-2xl border p-3.5 space-y-2.5 ${demo ? 'bg-emerald-950/20 border-emerald-500/35' : 'bg-[#121216] border-zinc-800'}`}>
      <div className="flex items-center gap-2">
        <Database className={`w-4 h-4 ${demo ? 'text-emerald-300' : 'text-zinc-400'}`} />
        <h2 className="text-[13.5px] font-bold text-white">Datos: {demo ? 'modo demostración' : 'modo negocio real'}</h2>
      </div>
      <p className="text-[12px] text-zinc-400">
        {demo
          ? 'Se muestran clientes, reservas y ventas de ejemplo para conocer la app.'
          : 'Arranca limpio: sin clientes de prueba y con la tienda en stock 0 hasta cargar inventario.'}
      </p>

      {confirm ? (
        <div className="rounded-xl bg-black/40 border border-red-500/40 p-2.5 space-y-2">
          <p className="text-[12px] text-zinc-200">
            {confirm === 'mode'
              ? `Esto reemplaza TODOS los datos actuales por ${demo ? 'un negocio vacío' : 'datos de ejemplo'}. No se puede deshacer.`
              : 'Esto borra todos los datos actuales y los vuelve al estado inicial. No se puede deshacer.'}
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => {
                const res = confirm === 'mode' ? setDemoMode(!demo) : resetBusinessData();
                report(res, 'Datos reemplazados.');
                setConfirm(null);
              }}
              className="py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[12px] font-bold"
            >
              Sí, continuar
            </button>
            <button onClick={() => setConfirm(null)} className="py-2 rounded-lg bg-zinc-800 text-zinc-200 text-[12px] font-bold">
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-1.5">
          <button onClick={() => setConfirm('mode')} className="py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-[12px] font-bold">
            {demo ? 'Pasar a negocio real' : 'Cargar demostración'}
          </button>
          <button
            onClick={() => setConfirm('reset')}
            className="py-2 rounded-xl bg-red-950/35 border border-red-500/40 text-red-300 text-[12px] font-bold flex items-center justify-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reiniciar datos
          </button>
        </div>
      )}
      <FlashMessage flash={flash} />
    </section>
  );
};

// ───────────── Subir al servidor los datos de este teléfono ─────────────

const ImportLocalSection: React.FC = () => {
  const { importLocalData } = useApp();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const { flash, report } = useFlash();

  return (
    <section className="rounded-2xl bg-[#121216] border border-sky-500/35 p-3.5 space-y-2.5">
      <div className="flex items-center gap-2">
        <Upload className="w-4 h-4 text-sky-300" />
        <h2 className="text-[13.5px] font-bold text-white">Datos de antes del servidor</h2>
      </div>
      <p className="text-[12px] text-zinc-400">
        Este teléfono tiene datos guardados de cuando la app funcionaba sin servidor. Puedes subirlos una vez para empezar con ellos.
      </p>
      {confirm ? (
        <div className="rounded-xl bg-black/40 border border-red-500/40 p-2.5 space-y-2">
          <p className="text-[12px] text-zinc-200">Esto reemplaza TODOS los datos del servidor por los de este teléfono. Todos los teléfonos verán el cambio. No se puede deshacer.</p>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                const res = await importLocalData().finally(() => setBusy(false));
                report(res, 'Datos subidos al servidor.');
                setConfirm(false);
              }}
              className="py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[12px] font-bold"
            >
              {busy ? 'Subiendo…' : 'Sí, reemplazar'}
            </button>
            <button onClick={() => setConfirm(false)} className="py-2 rounded-lg bg-zinc-800 text-zinc-200 text-[12px] font-bold">
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <button onClick={() => setConfirm(true)} className="w-full py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-[12px] font-bold">
          Subir datos de este teléfono
        </button>
      )}
      <FlashMessage flash={flash} />
    </section>
  );
};

// ───────────── Roles ─────────────

export const RolesScreen: React.FC = () => {
  const { role, session, can, localBackupAvailable } = useApp();
  const staffColumns = ROLE_ORDER.filter((r): r is StaffRole => r !== 'cliente');

  return (
    <div className="px-3.5 py-3.5 space-y-4">
      <div>
        <div className="flex items-center gap-1.5 text-purple-400 text-[11px] font-bold uppercase tracking-widest">
          <Shield className="w-3.5 h-3.5" />
          Accesos
        </div>
        <h1 className="font-display font-bold text-[20px] text-white leading-tight mt-0.5">Roles, PIN y datos</h1>
        <p className="text-[12px] text-zinc-400 mt-0.5">
          Sesión actual: <strong className="text-zinc-200">{session.name}</strong> ({ROLE_CONFIGS[role].label}). Para cambiar de rol, cierra sesión y entra con el PIN de ese rol.
        </p>
      </div>

      <PinManager />
      {can('canManageRoles') && <DataModeSection />}
      {can('canManageRoles') && localBackupAvailable && <ImportLocalSection />}

      <div className="space-y-2">
        {ROLE_ORDER.map((rId) => {
          const cfg = ROLE_CONFIGS[rId];
          const active = role === rId;
          return (
            <article key={rId} className={`rounded-2xl border p-3.5 space-y-2 ${active ? 'bg-[#17171d] border-red-500/45' : 'bg-[#121216] border-zinc-800'}`}>
              <div className="flex items-center gap-2">
                <span className="font-display font-bold text-[15px] text-white">{cfg.label}</span>
                {active && <span className="px-1.5 py-0.5 rounded bg-emerald-600/25 text-emerald-300 text-[10.5px] font-bold">Tu rol</span>}
              </div>
              <p className="text-[12px] text-zinc-400">{cfg.description}</p>
              <div className="flex flex-wrap gap-1 pt-1 border-t border-zinc-800/80">
                {cfg.bottomNav.map((nav) => (
                  <span key={nav.id} className="px-2 py-0.5 rounded-full bg-black/50 border border-zinc-800 text-[11px] text-zinc-300">
                    {nav.label}
                  </span>
                ))}
              </div>
            </article>
          );
        })}
      </div>

      <section className="space-y-2">
        <h2 className="font-display font-bold text-[15px] text-white">Matriz de permisos</h2>
        <div className="overflow-x-auto rounded-2xl border border-zinc-800 bg-[#121216]">
          <table className="w-full text-[11.5px]">
            <caption className="sr-only">Permisos por rol del personal</caption>
            <thead>
              <tr className="border-b border-zinc-800 text-zinc-400">
                <th scope="col" className="text-left p-2.5 font-semibold">
                  Función
                </th>
                {staffColumns.map((r) => (
                  <th key={r} scope="col" className="p-2 text-center font-bold">
                    <abbr title={ROLE_CONFIGS[r].label} className="no-underline">
                      {ROLE_CONFIGS[r].shortLabel.slice(0, 4)}
                    </abbr>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERMISSION_LABELS.map((perm) => (
                <tr key={perm.key} className="border-b border-zinc-800/50 last:border-b-0">
                  <th scope="row" className="p-2.5 text-left font-normal text-zinc-300">
                    {perm.label}
                  </th>
                  {staffColumns.map((r) => {
                    const allowed = ROLE_CONFIGS[r].permissions[perm.key];
                    return (
                      <td key={r} className="p-2 text-center">
                        {allowed ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400 mx-auto" aria-label="Sí" />
                        ) : (
                          <X className="w-3 h-3 text-zinc-700 mx-auto" aria-label="No" />
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

// ───────────── Sistema (desarrollador) ─────────────

export const SystemScreen: React.FC = () => {
  const { data, rates, ratesLoading, updateRatesNow, pushPermission, storageOk, today, server } = useApp();
  const [showDiag, setShowDiag] = useState(false);

  // Tamaño aproximado de lo guardado (localStorage usa UTF-16: 2 bytes por carácter).
  const storageKb = useMemo(() => Math.round((JSON.stringify(data).length * 2) / 1024), [data]);

  const swSupported = typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
  const swActive = swSupported && !!navigator.serviceWorker.controller;

  // El diagnóstico se arma con las tasas actuales en cada render: tras la consulta muestra lo recién recibido.
  const diagnostic = JSON.stringify(
    {
      usdtBrl: { rate: rates.usdtToBrl, source: rates.brlSource, live: rates.isLiveBrl, updatedAt: rates.brlUpdatedAt },
      ven: {
        oficial: rates.vesOficial,
        paralelo: rates.vesParalelo,
        mode: rates.venMode,
        divisor: rates.divisor,
        source: rates.vesSource,
        live: rates.isLiveVes,
        updatedAt: rates.vesUpdatedAt,
      },
      fetchedAt: rates.fetchedAt ? new Date(rates.fetchedAt).toISOString() : null,
      serviceWorker: { supported: swSupported, controlling: swActive, mode: import.meta.env.PROD ? 'production' : 'development' },
      pushPermission,
      storage: { ok: storageOk, approxKb: storageKb },
      server: { enabled: server.enabled, online: server.online, pending: server.pending, ready: server.ready },
    },
    null,
    2
  );

  const downloadBackup = () => {
    const backup = JSON.stringify({ exportedAt: new Date().toISOString(), data }, null, 2);
    downloadFile(`respaldo-ekp-${today}.json`, backup, 'application/json');
  };

  return (
    <div className="px-3.5 py-3.5 space-y-4">
      <div>
        <div className="flex items-center gap-1.5 text-purple-400 text-[11px] font-bold uppercase tracking-widest">
          <Terminal className="w-3.5 h-3.5" />
          Consola técnica
        </div>
        <h1 className="font-display font-bold text-[20px] text-white leading-tight mt-0.5">Sistema y diagnóstico</h1>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-[#121216] border border-zinc-800 p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 font-bold uppercase">
            <Activity className="w-3.5 h-3.5 text-emerald-400" />
            APIs
          </div>
          <div className="text-[12.5px] font-bold text-white mt-1">Dólar BRL: {rates.isLiveBrl ? 'En vivo' : 'Respaldo'}</div>
          <div className="text-[12px] text-zinc-400">Dólar VEN: {rates.isLiveVes ? 'En vivo' : 'Respaldo'}</div>
        </div>
        <div className="rounded-2xl bg-[#121216] border border-zinc-800 p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 font-bold uppercase">
            <Database className="w-3.5 h-3.5 text-sky-400" />
            {server.enabled ? 'Servidor' : 'Datos locales'}
          </div>
          <div className="text-[12.5px] font-bold text-white mt-1">
            {data.clients.length} clientes · {data.bookings.length} reservas
          </div>
          {server.enabled ? (
            <div className={`text-[12px] ${server.online ? 'text-zinc-400' : 'text-amber-300 font-bold'}`}>
              {server.online ? (server.pending > 0 ? `Enviando ${server.pending} cambio(s)` : 'Conectado · al día') : 'Sin conexión'}
            </div>
          ) : (
            <div className={`text-[12px] ${storageOk ? 'text-zinc-400' : 'text-red-400 font-bold'}`}>
              {storageOk ? `≈ ${storageKb} KB guardados` : 'No se pudo guardar'}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => {
            setShowDiag(true);
            void updateRatesNow();
          }}
          disabled={ratesLoading}
          className="py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 hover:border-purple-500/50 text-white text-[12px] font-bold flex items-center justify-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${ratesLoading ? 'animate-spin' : ''}`} />
          Consultar APIs
        </button>
        <button
          onClick={downloadBackup}
          className="py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 hover:border-sky-500/50 text-white text-[12px] font-bold flex items-center justify-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5 text-sky-400" />
          Respaldo JSON
        </button>
      </div>

      {showDiag && (
        <pre aria-live="polite" className="rounded-2xl bg-black border border-zinc-800 p-3 text-[11px] text-emerald-300 overflow-x-auto leading-relaxed">
          {ratesLoading ? 'Consultando APIs…' : diagnostic}
        </pre>
      )}

      <div className="rounded-2xl bg-[#121216] border border-zinc-800 p-3.5 space-y-2 text-[11.5px]">
        <div className="font-bold text-white uppercase tracking-wider text-[11px]">Fuentes de tasas</div>
        <div className="text-zinc-400 font-mono break-all">• https://api.binance.com/api/v3/ticker/price?symbol=USDTBRL</div>
        <div className="text-zinc-400 font-mono break-all">• https://api.coingecko.com/api/v3/simple/price?ids=tether&vs_currencies=brl</div>
        <div className="text-zinc-400 font-mono break-all">• https://ve.dolarapi.com/v1/dolares</div>
      </div>

      <p className="text-[11.5px] text-zinc-500">El cambio de modo demo y el reinicio de datos están en «Roles, PIN y datos», con confirmación.</p>
    </div>
  );
};
