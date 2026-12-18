import React, { useState } from 'react';
import {
  Activity,
  BellRing,
  Check,
  Database,
  RefreshCw,
  RotateCcw,
  Shield,
  Terminal,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PERMISSION_LABELS, ROLE_CONFIGS, ROLE_ORDER } from '../data/roles';

export const RolesScreen: React.FC = () => {
  const { role, setRole } = useApp();

  return (
    <div className="px-3.5 py-3.5 space-y-4">
      <div>
        <div className="flex items-center gap-1.5 text-purple-400 text-[10px] font-bold uppercase tracking-widest">
          <Shield className="w-3.5 h-3.5" />
          RBAC Multi-Rol
        </div>
        <h1 className="font-display font-bold text-[20px] text-white leading-tight mt-0.5">
          Roles y Permisos
        </h1>
        <p className="text-[11px] text-zinc-400 mt-0.5">
          Cada rol tiene su propia barra inferior (downbar), menú lateral y permisos.
        </p>
      </div>

      {/* Selector rápido */}
      <div className="space-y-2">
        {ROLE_ORDER.map((rId) => {
          const cfg = ROLE_CONFIGS[rId];
          const active = role === rId;
          return (
            <article
              key={rId}
              className={`rounded-2xl border p-3.5 space-y-2 ${
                active ? 'bg-[#17171d] border-red-500/45' : 'bg-[#121216] border-zinc-800'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display font-bold text-[15px] text-white">{cfg.label}</span>
                    <span className={`px-1.5 py-0.5 rounded text-[8.5px] font-bold uppercase border ${cfg.badgeClass}`}>
                      {cfg.bottomNav.length} tabs
                    </span>
                  </div>
                  <p className="text-[10.5px] text-zinc-400 mt-0.5">{cfg.description}</p>
                </div>
                <button
                  onClick={() => setRole(rId)}
                  className={`px-2.5 py-1.5 rounded-lg text-[10.5px] font-bold shrink-0 ${
                    active ? 'bg-emerald-600 text-white' : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200'
                  }`}
                >
                  {active ? 'Activo' : 'Probar'}
                </button>
              </div>
              <div className="flex flex-wrap gap-1 pt-1 border-t border-zinc-800/80">
                {cfg.bottomNav.map((nav) => (
                  <span
                    key={nav.id}
                    className="px-2 py-0.5 rounded-full bg-black/50 border border-zinc-800 text-[9.5px] text-zinc-300"
                  >
                    {nav.label}
                  </span>
                ))}
              </div>
            </article>
          );
        })}
      </div>

      {/* Matriz de permisos */}
      <section className="space-y-2">
        <h2 className="font-display font-bold text-[15px] text-white">Matriz de Permisos</h2>
        <div className="overflow-x-auto rounded-2xl border border-zinc-800 bg-[#121216]">
          <table className="w-full text-[10px]">
            <thead>
              <tr className="border-b border-zinc-800 text-zinc-400">
                <th className="text-left p-2.5 font-semibold">Función</th>
                {(['operador', 'gerente', 'admin', 'developer'] as const).map((r) => (
                  <th key={r} className="p-2 text-center font-bold uppercase">
                    {r.slice(0, 3)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERMISSION_LABELS.map((perm) => (
                <tr key={perm.key} className="border-b border-zinc-800/50 last:border-b-0">
                  <td className="p-2.5 text-zinc-300">{perm.label}</td>
                  {(['operador', 'gerente', 'admin', 'developer'] as const).map((r) => {
                    const allowed = ROLE_CONFIGS[r].permissions[perm.key];
                    return (
                      <td key={r} className="p-2 text-center">
                        {allowed ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400 mx-auto" />
                        ) : (
                          <X className="w-3 h-3 text-zinc-700 mx-auto" />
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

export const SystemScreen: React.FC = () => {
  const {
    rates,
    ratesLoading,
    updateRatesNow,
    pushPermission,
    triggerPushAlert,
    resetDemoData,
    clients,
    bookings,
    products,
    storeOrders,
  } = useApp();

  const [pingResult, setPingResult] = useState<string | null>(null);

  const runApiDiag = async () => {
    setPingResult('Consultando APIs en vivo...');
    await updateRatesNow();
    setPingResult(
      JSON.stringify(
        {
          usdtBrl: { rate: rates.usdtToBrl, source: rates.brlSource, live: rates.isLiveBrl },
          ven: {
            oficial: rates.vesOficial,
            paralelo: rates.vesParalelo,
            divisor: rates.divisor,
            source: rates.vesSource,
            live: rates.isLiveVes,
          },
          swSupported: typeof navigator !== 'undefined' && 'serviceWorker' in navigator,
          pushPermission,
        },
        null,
        2
      )
    );
  };

  return (
    <div className="px-3.5 py-3.5 space-y-4">
      <div>
        <div className="flex items-center gap-1.5 text-purple-400 text-[10px] font-bold uppercase tracking-widest">
          <Terminal className="w-3.5 h-3.5" />
          Consola Developer
        </div>
        <h1 className="font-display font-bold text-[20px] text-white leading-tight mt-0.5">
          Sistema & Diagnóstico
        </h1>
      </div>

      {/* Estado rápido */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-[#121216] border border-zinc-800 p-3">
          <div className="flex items-center gap-1.5 text-[10px] text-zinc-400 font-bold uppercase">
            <Activity className="w-3.5 h-3.5 text-emerald-400" />
            APIs Live
          </div>
          <div className="text-[12px] font-bold text-white mt-1">
            USDT/BRL: {rates.isLiveBrl ? 'OK' : 'Fallback'}
          </div>
          <div className="text-[11px] text-zinc-400">
            VEN BCV: {rates.isLiveVes ? 'OK' : 'Fallback'}
          </div>
        </div>

        <div className="rounded-2xl bg-[#121216] border border-zinc-800 p-3">
          <div className="flex items-center gap-1.5 text-[10px] text-zinc-400 font-bold uppercase">
            <Database className="w-3.5 h-3.5 text-sky-400" />
            Estado Local
          </div>
          <div className="text-[11.5px] font-bold text-white mt-1">
            {clients.length} clientes · {bookings.length} turnos
          </div>
          <div className="text-[10.5px] text-zinc-400">
            {products.length} prod · {storeOrders.length} pedidos
          </div>
        </div>
      </div>

      {/* Botones técnicos */}
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => void runApiDiag()}
          disabled={ratesLoading}
          className="py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 hover:border-purple-500/50 text-white text-[11.5px] font-bold flex items-center justify-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${ratesLoading ? 'animate-spin' : ''}`} />
          Test APIs JSON
        </button>
        <button
          onClick={() =>
            triggerPushAlert(
              '🧪 Push de prueba (Developer)',
              'El Service Worker y el banner in-app responden correctamente.',
              'vehiculo_listo'
            )
          }
          className="py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 hover:border-red-500/50 text-white text-[11.5px] font-bold flex items-center justify-center gap-1.5"
        >
          <BellRing className="w-3.5 h-3.5 text-red-400" />
          Test Push
        </button>
      </div>

      {pingResult && (
        <pre className="rounded-2xl bg-black border border-zinc-800 p-3 text-[10px] text-emerald-300 overflow-x-auto leading-relaxed">
          {pingResult}
        </pre>
      )}

      {/* Endpoints configurados */}
      <div className="rounded-2xl bg-[#121216] border border-zinc-800 p-3.5 space-y-2 text-[10.5px]">
        <div className="font-bold text-white uppercase tracking-wider text-[10px]">
          Endpoints Activos
        </div>
        <div className="text-zinc-400 font-mono break-all">
          • https://api.binance.com/api/v3/ticker/price?symbol=USDTBRL
        </div>
        <div className="text-zinc-400 font-mono break-all">
          • https://api.coingecko.com/api/v3/simple/price?ids=tether&vs_currencies=brl
        </div>
        <div className="text-zinc-400 font-mono break-all">
          • https://ve.dolarapi.com/v1/dolares
        </div>
      </div>

      {/* Reset demo */}
      <button
        onClick={resetDemoData}
        className="w-full py-2.5 rounded-xl bg-red-950/35 border border-red-500/40 hover:bg-red-900/40 text-red-300 text-[12px] font-bold flex items-center justify-center gap-1.5"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        Reiniciar datos demo (localStorage)
      </button>
    </div>
  );
};
