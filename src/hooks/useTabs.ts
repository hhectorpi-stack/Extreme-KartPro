import { useState } from 'react';

/**
 * Pestaña activa y la animación de entrada: al ir hacia la derecha, el contenido nuevo entra desde la
 * derecha. Si la pestaña elegida deja de existir (otro rol, otra pantalla), vuelve a la primera.
 */
export function useTabs<T extends string>(ids: readonly T[]): [T, (id: T) => void, string] {
  const [chosen, setChosen] = useState<T>(ids[0]);
  const [slide, setSlide] = useState('');
  const active = ids.includes(chosen) ? chosen : ids[0];
  const change = (id: T) => {
    if (id === active) return;
    setSlide(ids.indexOf(id) > ids.indexOf(active) ? 'tab-from-right' : 'tab-from-left');
    setChosen(id);
  };
  return [active, change, slide];
}
