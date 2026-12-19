/**
 * Comprobación de tipos (sin código): el contrato escrito a mano para la función de
 * Supabase (supabase/functions/_shared/core.d.ts) tiene que seguir de acuerdo con el
 * núcleo real. Si alguien cambia uno sin el otro, `npm run typecheck` falla aquí.
 */
import type * as Decl from '../../supabase/functions/_shared/core';
import type * as Real from './core';

type Assert<T extends true> = T;
type Fits<A, B> = [A] extends [B] ? true : false;

export type ServerContractChecks = [
  // Lo que arma la función tiene que servirle al núcleo…
  Assert<Fits<Decl.ServerEnv, Real.ServerEnv>>,
  Assert<Fits<Decl.ServerStore, Real.ServerStore>>,
  Assert<Fits<Decl.ServerRequest, Real.ServerRequest>>,
  Assert<Fits<Decl.Identity, Real.Identity>>,
  // …y lo que el núcleo entrega tiene que ser lo que la función espera.
  Assert<Fits<Real.ServerResponse, Decl.ServerResponse>>,
  Assert<Fits<Real.PushSub, Decl.PushSub>>,
  Assert<Fits<Real.PushPayload, Decl.PushPayload>>,
  Assert<Fits<Real.StaffSessionRecord, Decl.StaffSessionRecord>>,
  Assert<Fits<typeof Real.handle, typeof Decl.handle>>,
  Assert<Fits<typeof Real.fetchLiveRatePatch, typeof Decl.fetchLiveRatePatch>>,
  Assert<Fits<typeof Real.setBusinessTimeZone, typeof Decl.setBusinessTimeZone>>,
  Assert<Fits<typeof Real.COMMANDS, typeof Decl.COMMANDS>>,
];
