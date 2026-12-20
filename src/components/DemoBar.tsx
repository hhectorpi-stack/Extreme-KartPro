import React from 'react';
import { useApp } from '../context/app-context';
import { WEB_QUERY } from '../data/navigation';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { IconPanel, IconUsers } from './icons/PremiumIcons';

const BUTTON = 'h-8 px-3 rounded-lg text-[12.5px] font-bold flex items-center gap-1.5 shrink-0';

/**
 * Solo en la demo web, fuera del marco de la app: cambia entre la cuenta de cliente y la de administrador
 * de prueba y, en una computadora, deja ver el panel como en el teléfono.
 */
export const DemoBar: React.FC = () => {
  const { isStaff, enterDemoAdmin, enterDemoClient, navigate, webPanel, phoneView, setPhoneView } = useApp();
  const computer = useMediaQuery(WEB_QUERY);

  const toAdmin = () => {
    void enterDemoAdmin().then((res) => {
      if (res.ok) navigate('dashboard');
    });
  };

  const switchView = () => {
    setPhoneView(!phoneView);
    navigate('dashboard');
  };

  return (
    <div className="fixed inset-x-0 top-0 z-30 h-[var(--demo-bar)] bg-[#141419] border-b border-zinc-800 flex justify-center">
      <div className={`w-full px-3.5 flex items-center justify-between gap-3 ${webPanel ? 'max-w-[1240px]' : 'sm:max-w-[420px]'}`}>
        {isStaff && computer ? (
          <button onClick={switchView} className={`${BUTTON} bg-zinc-900 border border-zinc-700 text-zinc-100 hover:border-zinc-500`}>
            {phoneView ? 'Ver en computadora' : 'Ver en teléfono'}
          </button>
        ) : (
          <span className="text-[12px] text-zinc-400 truncate">Demostración</span>
        )}
        <button onClick={isStaff ? () => void enterDemoClient() : toAdmin} className={`${BUTTON} bg-zinc-100 hover:bg-white text-zinc-900`}>
          {isStaff ? <IconUsers className="w-4 h-4" /> : <IconPanel className="w-4 h-4" />}
          {isStaff ? 'Volver a cuenta cliente' : 'Pasar a cuenta admin'}
        </button>
      </div>
    </div>
  );
};
