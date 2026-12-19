import { useCallback, useEffect, useState } from 'react';
import { useApp } from '../context/app-context';
import { staffPinStatus } from '../lib/pins';
import { serverEnabled } from '../services/server/config';
import type { StaffRole } from '../types';

/** Qué roles del personal tienen PIN. Sin servidor se sabe al instante; con servidor se pregunta. */
export function usePinStatus() {
  const { getPinStatus } = useApp();
  const [status, setStatus] = useState<Record<StaffRole, boolean> | null>(() => (serverEnabled ? null : staffPinStatus()));
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(() => {
    getPinStatus().then(
      (s) => {
        setStatus(s);
        setError(null);
      },
      (err: unknown) => setError(err instanceof Error ? err.message : 'No se pudo consultar el servidor.')
    );
  }, [getPinStatus]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { status, error, reload };
}
