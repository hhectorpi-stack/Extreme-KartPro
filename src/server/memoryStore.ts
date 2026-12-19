import type { AppData } from '../state/types';
import type { PushSub, ServerStore, StaffSessionRecord } from './core';

/** Almacenamiento en memoria con la misma semántica que el de Supabase (para pruebas y desarrollo). */
export function createMemoryStore() {
  let state: { data: unknown; version: number } | null = null;
  let rates: unknown = null;
  const pins = new Map<string, { salt: string; hash: string }>();
  const sessions = new Map<string, StaffSessionRecord>();
  const attempts = new Map<string, { failures: number; lockedUntil: string | null }>();
  const commands = new Map<string, { ok: boolean; result: unknown }>();
  const subs = new Map<string, PushSub>();
  /** Copia por JSON, como hace la base de datos. */
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

  const store: ServerStore = {
    async loadState() {
      return state ? clone(state) : null;
    },
    async saveState(data: AppData, expected: number) {
      const current = state?.version ?? 0;
      if (current !== expected) return null;
      state = { data: clone(data), version: current + 1 };
      return state.version;
    },
    async loadRates() {
      return rates ? clone(rates) : null;
    },
    async saveRates(r) {
      rates = clone(r);
    },
    async getPins() {
      return Object.fromEntries(pins);
    },
    async setPin(role, record) {
      pins.set(role, { ...record });
    },
    async createSession(tokenHash, rec) {
      sessions.set(tokenHash, { ...rec });
    },
    async getSession(tokenHash) {
      return sessions.get(tokenHash) ?? null;
    },
    async deleteSession(tokenHash) {
      sessions.delete(tokenHash);
    },
    async getAttempts(key) {
      return attempts.get(key) ?? null;
    },
    async setAttempts(key, value) {
      if (value) attempts.set(key, { ...value });
      else attempts.delete(key);
    },
    async findCommand(id) {
      return commands.get(id) ?? null;
    },
    async logCommand(entry) {
      if (!commands.has(entry.id)) commands.set(entry.id, { ok: entry.ok, result: clone(entry.result) });
    },
    async listPushSubs() {
      return [...subs.values()];
    },
    async savePushSub(sub) {
      subs.set(sub.endpoint, { ...sub });
    },
    async deletePushSub(endpoint) {
      subs.delete(endpoint);
    },
  };

  return {
    store,
    /** Para las pruebas: simular que otro teléfono guardó en el medio. */
    bumpVersion() {
      if (state) state = { ...state, version: state.version + 1 };
    },
    get version() {
      return state?.version ?? 0;
    },
    get commandCount() {
      return commands.size;
    },
    get subs() {
      return [...subs.values()];
    },
  };
}
