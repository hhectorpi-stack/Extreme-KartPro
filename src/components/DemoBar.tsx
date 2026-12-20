import React from 'react';
import { useApp } from '../context/app-context';
import { IconPanel, IconUsers } from './icons/PremiumIcons';

/** Solo en la demo web, fuera del marco de la app: cambia entre la cuenta de cliente y la de administrador de prueba. */
export const DemoBar: React.FC = () => {
  const { isStaff, enterDemoAdmin, enterDemoClient, navigate } = useApp();

  const toAdmin = () => {
    void enterDemoAdmin().then((res) => {
      if (res.ok) navigate('dashboard');
    });
  };

  return (
    <div className="fixed inset-x-0 top-0 z-30 h-[var(--demo-bar)] bg-[#141419] border-b border-zinc-800 flex justify-center">
      <div className="w-full sm:max-w-[420px] px-3.5 flex items-center justify-between gap-3">
        <span className="text-[12px] text-zinc-400 truncate">Demostración</span>
        <button
          onClick={isStaff ? () => void enterDemoClient() : toAdmin}
          className="h-8 px-3 rounded-lg bg-zinc-100 hover:bg-white text-zinc-900 text-[12.5px] font-bold flex items-center gap-1.5 shrink-0"
        >
          {isStaff ? <IconUsers className="w-4 h-4" /> : <IconPanel className="w-4 h-4" />}
          {isStaff ? 'Volver a cuenta cliente' : 'Pasar a cuenta admin'}
        </button>
      </div>
    </div>
  );
};
