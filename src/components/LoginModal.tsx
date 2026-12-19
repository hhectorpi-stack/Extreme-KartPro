import React, { useCallback, useEffect, useState } from 'react';
import { KeyRound, ShieldCheck, UserRound } from 'lucide-react';
import { useApp } from '../context/app-context';
import { ROLE_CONFIGS } from '../data/roles';
import { useFlash } from '../hooks/useFlash';
import { usePinStatus } from '../hooks/usePinStatus';
import { STAFF_ROLES } from '../lib/pins';
import { findClientByPhone } from '../state/selectors';
import type { StaffRole } from '../types';
import { BTN_PRIMARY, INPUT, LABEL } from './styles';
import { FlashMessage, Modal } from './ui';

type Tab = 'cliente' | 'personal';

const SUBMIT = `${BTN_PRIMARY} w-full py-2.5 font-display text-[14px] uppercase tracking-wide`;
const RESEND_SECONDS = 45;

/** Mientras una petición está en camino el botón no se puede volver a tocar. */
function useBusy() {
  const [busy, setBusy] = useState(false);
  const run = useCallback(async <T,>(fn: () => Promise<T>): Promise<T> => {
    setBusy(true);
    try {
      return await fn();
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, run };
}

const NameAndPlate: React.FC<{
  name: string;
  plate: string;
  setName: (v: string) => void;
  setPlate: (v: string) => void;
}> = ({ name, plate, setName, setPlate }) => (
  <>
    <div>
      <label className={LABEL} htmlFor="login-name">Nombre y apellido</label>
      <input
        id="login-name"
        autoComplete="name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Como quieres que aparezca en tu tarjeta"
        className={INPUT}
      />
    </div>
    <div>
      <label className={LABEL} htmlFor="login-plate">Placa (opcional)</label>
      <input
        id="login-plate"
        value={plate}
        onChange={(e) => setPlate(e.target.value.toUpperCase())}
        placeholder="AB123CD"
        className={INPUT}
      />
    </div>
  </>
);

/** Sin servidor: el cliente entra con su teléfono (los datos viven en este dispositivo). */
const LocalClientForm: React.FC = () => {
  const { loginClient, data } = useApp();
  const { flash, report } = useFlash();
  const { busy, run } = useBusy();
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [plate, setPlate] = useState('');
  const existing = findClientByPhone(data.clients, phone);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    report(await run(() => loginClient({ phone, name, plate })));
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <div>
        <label className={LABEL} htmlFor="login-phone">Teléfono</label>
        <input
          id="login-phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="+58 414 555 0101"
          className={INPUT}
          required
        />
      </div>

      {existing ? (
        <p className="rounded-xl bg-emerald-950/30 border border-emerald-500/35 px-3 py-2 text-[12px] text-emerald-200">
          ¡Hola de nuevo, {existing.name.split(' ')[0]}! Entra para ver tu tarjeta.
        </p>
      ) : (
        <>
          <NameAndPlate name={name} plate={plate} setName={setName} setPlate={setPlate} />
          <p className="text-[11.5px] text-zinc-500">Si es tu primera vez, te creamos la tarjeta con tu ID de miembro.</p>
        </>
      )}

      <FlashMessage flash={flash} />
      <button type="submit" disabled={busy} className={SUBMIT}>
        {existing ? 'Entrar' : 'Crear mi tarjeta'}
      </button>
    </form>
  );
};

/** Con servidor: teléfono → código por SMS → (primera vez) nombre y placa. */
const ServerClientForm: React.FC = () => {
  const { requestClientCode, verifyClientCode, registerClient, server } = useApp();
  const { flash, report, show } = useFlash();
  const { busy, run } = useBusy();
  const [step, setStep] = useState<'phone' | 'code' | 'register'>(() => (server.needsRegistration ? 'register' : 'phone'));
  const [phone, setPhone] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [plate, setPlate] = useState('');
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = window.setTimeout(() => setWait((w) => w - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);

  const sendCode = async () => {
    const res = await run(() => requestClientCode(phone));
    if (!report(res) || !res.ok) return;
    setSentTo(res.phone);
    setCode('');
    setStep('code');
    setWait(RESEND_SECONDS);
    show(`Te enviamos un código por SMS al ${res.phone}.`);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 'phone') return sendCode();
    if (step === 'code') {
      const res = await run(() => verifyClientCode(sentTo, code));
      if (report(res) && res.ok && res.needsRegistration) setStep('register');
      return;
    }
    report(await run(() => registerClient({ name, plate })));
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      {step === 'phone' && (
        <>
          <div>
            <label className={LABEL} htmlFor="login-phone">Teléfono</label>
            <input
              id="login-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+58 414 555 0101"
              className={INPUT}
              required
            />
          </div>
          <p className="text-[11.5px] text-zinc-500">Con el código del país. Te llega un SMS con un código de 6 dígitos.</p>
        </>
      )}

      {step === 'code' && (
        <>
          <div>
            <label className={LABEL} htmlFor="login-code">Código del SMS</label>
            <input
              id="login-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              placeholder="······"
              className={`${INPUT} tracking-[0.5em] text-center`}
              autoFocus
              required
            />
          </div>
          <div className="flex items-center justify-between text-[11.5px]">
            <button type="button" onClick={() => setStep('phone')} className="text-zinc-400 hover:text-white">
              Cambiar número
            </button>
            <button type="button" disabled={wait > 0 || busy} onClick={() => void sendCode()} className="text-red-400 hover:text-red-300 disabled:text-zinc-600">
              {wait > 0 ? `Reenviar en ${wait} s` : 'Reenviar código'}
            </button>
          </div>
        </>
      )}

      {step === 'register' && (
        <>
          <p className="rounded-xl bg-emerald-950/30 border border-emerald-500/35 px-3 py-2 text-[12px] text-emerald-200">
            Teléfono verificado. Falta tu nombre para crear la tarjeta con tu ID de miembro.
          </p>
          <NameAndPlate name={name} plate={plate} setName={setName} setPlate={setPlate} />
        </>
      )}

      <FlashMessage flash={flash} />
      <button type="submit" disabled={busy} className={SUBMIT}>
        {step === 'phone' ? 'Enviar código' : step === 'code' ? 'Entrar' : 'Crear mi tarjeta'}
      </button>
    </form>
  );
};

const StaffForm: React.FC = () => {
  const { loginStaff, createAdminPin } = useApp();
  const { flash, report } = useFlash();
  const { busy, run } = useBusy();
  const { status, error } = usePinStatus();
  const [role, setRole] = useState<StaffRole>('operador');
  const [name, setName] = useState('');
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const setupAdmin = role === 'admin' && status !== null && !status.admin;
  const noPin = status !== null && !setupAdmin && !status[role];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await run(() => (setupAdmin ? createAdminPin({ name, pin, confirm }) : loginStaff({ name, role, pin })));
    if (!report(res)) setPin('');
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <div>
        <span className={LABEL}>Rol</span>
        <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Rol">
          {STAFF_ROLES.map((r) => (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={role === r}
              onClick={() => {
                setRole(r);
                setPin('');
                setConfirm('');
              }}
              className={`py-2 rounded-xl border text-[12px] font-bold transition-colors ${
                role === r ? 'bg-red-600/20 border-red-500/60 text-white' : 'bg-zinc-950 border-zinc-800 text-zinc-400'
              }`}
            >
              {ROLE_CONFIGS[r].label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className={LABEL} htmlFor="staff-name">Tu nombre</label>
        <input id="staff-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Queda registrado en la bitácora" className={INPUT} />
      </div>

      {error && (
        <p className="rounded-xl bg-amber-500/10 border border-amber-500/40 px-3 py-2 text-[12px] text-amber-200">{error}</p>
      )}

      {noPin ? (
        <p className="rounded-xl bg-amber-500/10 border border-amber-500/40 px-3 py-2 text-[12px] text-amber-200">
          Este rol todavía no tiene PIN. El administrador lo asigna en <strong>Roles y permisos</strong>.
        </p>
      ) : (
        <>
          {setupAdmin && (
            <p className="rounded-xl bg-sky-500/10 border border-sky-500/40 px-3 py-2 text-[12px] text-sky-200">
              Primer uso: crea el PIN del administrador (4 a 8 dígitos). Guárdalo bien: con él asignarás los PIN del resto del personal.
            </p>
          )}
          <div className={setupAdmin ? 'grid grid-cols-2 gap-2' : ''}>
            <div>
              <label className={LABEL} htmlFor="staff-pin">{setupAdmin ? 'PIN nuevo' : 'PIN'}</label>
              <input
                id="staff-pin"
                type="password"
                inputMode="numeric"
                autoComplete={setupAdmin ? 'new-password' : 'current-password'}
                maxLength={8}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                className={`${INPUT} tracking-[0.4em]`}
              />
            </div>
            {setupAdmin && (
              <div>
                <label className={LABEL} htmlFor="staff-pin2">Repite el PIN</label>
                <input
                  id="staff-pin2"
                  type="password"
                  inputMode="numeric"
                  autoComplete="new-password"
                  maxLength={8}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value.replace(/\D/g, ''))}
                  className={`${INPUT} tracking-[0.4em]`}
                />
              </div>
            )}
          </div>
        </>
      )}

      <FlashMessage flash={flash} />
      <button type="submit" disabled={noPin || busy} className={SUBMIT}>
        {setupAdmin ? 'Crear PIN y entrar' : 'Entrar'}
      </button>
    </form>
  );
};

export const LoginModal: React.FC = () => {
  const { loginOpen, setLoginOpen, server } = useApp();
  const [tab, setTab] = useState<Tab>('cliente');

  return (
    <Modal
      open={loginOpen}
      onClose={() => setLoginOpen(false)}
      title="Entrar"
      subtitle="Extreme Kart Pro"
      icon={<KeyRound className="w-4 h-4 text-red-400" />}
    >
      <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-black/50 border border-zinc-800 mb-4" role="tablist">
        {(
          [
            { id: 'cliente', label: 'Soy cliente', Icon: UserRound },
            { id: 'personal', label: 'Personal', Icon: ShieldCheck },
          ] as const
        ).map(({ id, label, Icon }) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`py-2 rounded-lg text-[12.5px] font-bold flex items-center justify-center gap-1.5 ${
              tab === id ? 'bg-red-600 text-white' : 'text-zinc-400'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>
      {tab === 'personal' ? <StaffForm /> : server.enabled ? <ServerClientForm /> : <LocalClientForm />}
    </Modal>
  );
};
