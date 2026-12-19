// Contrato del núcleo del servidor para la función `api` (Deno).
//
// core.js se genera con `npm run server:build` desde src/server/core.ts. Este archivo
// describe solo lo que la función usa; src/server/contract.ts comprueba en cada
// `npm run typecheck` que siga de acuerdo con el código real.

export type StaffRole = 'operador' | 'gerente' | 'admin' | 'developer';
export type UserRole = 'cliente' | StaffRole;

export interface PinRecord {
  salt: string;
  hash: string;
}

export interface StaffSessionRecord {
  role: StaffRole;
  name: string;
  expiresAt: string;
}

export interface PushSub {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  role: UserRole;
  clientId: string | null;
}

export interface PushPayload {
  title: string;
  body: string;
  tag: string;
  url: string;
}

/** Datos de la app y tasas viajan como JSON: la función no los interpreta. */
export type AppDataJson = object;
export type RatesJson = object;

export interface ServerStore {
  loadState(): Promise<{ data: unknown; version: number } | null>;
  /** Guarda si la versión sigue siendo `expected` (0 = crear). Devuelve la versión nueva, o null si otro guardó antes. */
  saveState(data: AppDataJson, expected: number): Promise<number | null>;
  loadRates(): Promise<unknown | null>;
  saveRates(rates: RatesJson): Promise<void>;
  getPins(): Promise<Partial<Record<StaffRole, PinRecord>>>;
  setPin(role: StaffRole, record: PinRecord): Promise<void>;
  createSession(tokenHash: string, rec: StaffSessionRecord): Promise<void>;
  getSession(tokenHash: string): Promise<StaffSessionRecord | null>;
  deleteSession(tokenHash: string): Promise<void>;
  getAttempts(key: string): Promise<{ failures: number; lockedUntil: string | null } | null>;
  setAttempts(key: string, value: { failures: number; lockedUntil: string | null } | null): Promise<void>;
  findCommand(id: string): Promise<{ ok: boolean; result: unknown } | null>;
  logCommand(entry: { id: string; actor: unknown; name: string; args: unknown; ok: boolean; result: unknown }): Promise<void>;
  listPushSubs(): Promise<PushSub[]>;
  savePushSub(sub: PushSub): Promise<void>;
  deletePushSub(endpoint: string): Promise<void>;
}

export interface ServerEnv {
  store: ServerStore;
  now: () => Date;
  fetchRates: () => Promise<RatesJson>;
  sendPush?: (sub: PushSub, payload: PushPayload) => Promise<'ok' | 'gone' | 'error'>;
  broadcast?: (version: number) => Promise<void>;
  vapidPublicKey?: string;
  initialData?: 'demo' | 'limpio';
}

export type Identity =
  | { kind: 'guest' }
  | { kind: 'client'; phone: string }
  | { kind: 'staffToken'; token: string }
  | { kind: 'cron' };

export interface ServerRequest {
  identity: Identity;
  ip: string;
  body: unknown;
}

export interface ServerResponse {
  status: number;
  body: Record<string, unknown>;
}

export declare const COMMANDS: Set<string>;
export declare const STAFF_SESSION_HOURS: number;
export declare function handle(env: ServerEnv, req: ServerRequest): Promise<ServerResponse>;
export declare function fetchLiveRatePatch(): Promise<RatesJson>;
export declare function setBusinessTimeZone(timeZone: string | null): void;
