import React, { useState } from 'react';
import { KeyRound, Lock, ShieldCheck, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ROLE_CONFIGS, ROLE_ORDER } from '../data/roles';
import type { UserRole } from '../types';

export const LoginModal: React.FC = () => {
  const { authModalOpen, setAuthModalOpen, authSession, loginAs } = useApp();
  const [name, setName] = useState(authSession.name);
  const [contact, setContact] = useState(authSession.contact || 'admin@extremekartpro.app');
  const [selectedRole, setSelectedRole] = useState<UserRole>(authSession.role);
  const [pin, setPin] = useState('1234');

  if (!authModalOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contact.trim()) return;
    loginAs(name, contact, selectedRole);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-[380px] rounded-3xl bg-[#111115] border border-zinc-800 overflow-hidden shadow-2xl"
      >
        <div className="carbon-surface px-4 py-3.5 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-red-400" />
            <div>
              <h2 className="font-display font-bold text-[15px] text-white leading-tight">
                Acceso por Sesión & Rol
              </h2>
              <p className="text-[9.5px] text-zinc-400">Listo para enlazar Supabase / Firebase Auth</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAuthModalOpen(false)}
            className="h-8 w-8 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="rounded-xl bg-emerald-950/30 border border-emerald-500/35 px-3 py-2 flex items-center gap-2 text-[10.5px] text-emerald-200">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              Sesión actual: <strong>{authSession.name}</strong> ({ROLE_CONFIGS[authSession.role].label})
            </span>
          </div>

          <div className="space-y-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nombre completo"
              className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3 py-2 text-[12.5px] text-white"
            />
            <input
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="Correo o teléfono"
              className="w-full rounded-xl bg-black/60 border border-zinc-700 px-3 py-2 text-[12.5px] text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value as UserRole)}
                className="rounded-xl bg-black/60 border border-zinc-700 px-2.5 py-2 text-[12px] text-white"
              >
                {ROLE_ORDER.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_CONFIGS[r].label}
                  </option>
                ))}
              </select>
              <input
                type="password"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="PIN demo"
                className="rounded-xl bg-black/60 border border-zinc-700 px-3 py-2 text-[12px] text-white"
              />
            </div>
          </div>

          <div className="text-[9.5px] text-zinc-500 flex items-center gap-1.5">
            <Lock className="w-3 h-3 shrink-0" />
            Token sesión: <code className="text-zinc-300">{authSession.tokenPreview}</code>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-display font-bold text-[13.5px] uppercase tracking-wide"
          >
            Iniciar sesión
          </button>
        </div>
      </form>
    </div>
  );
};
