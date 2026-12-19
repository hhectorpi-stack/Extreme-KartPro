// Almacenamiento del servidor sobre las tablas de Supabase (ver supabase/migrations).
// La función usa la clave de servicio: las tablas no tienen políticas RLS públicas.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import type { PushSub, ServerStore, StaffSessionRecord } from '../_shared/core.js';

const STATE_ID = 'main';
const RATES_ID = 'rates';

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

export function createSupabaseStore(db: SupabaseClient): ServerStore {
  return {
    async loadState() {
      const row = check(await db.from('app_state').select('data, version').eq('id', STATE_ID).maybeSingle());
      return row ? { data: row.data, version: Number(row.version) } : null;
    },

    async saveState(data, expected) {
      const now = new Date().toISOString();
      if (expected === 0) {
        const res = await db.from('app_state').insert({ id: STATE_ID, data, version: 1, updated_at: now });
        // 23505: otra petición creó el estado primero.
        if (res.error) return res.error.code === '23505' ? null : Promise.reject(new Error(res.error.message));
        return 1;
      }
      const rows = check(
        await db
          .from('app_state')
          .update({ data, version: expected + 1, updated_at: now })
          .eq('id', STATE_ID)
          .eq('version', expected)
          .select('version')
      );
      return rows && rows.length > 0 ? Number(rows[0].version) : null;
    },

    async loadRates() {
      const row = check(await db.from('app_state').select('data').eq('id', RATES_ID).maybeSingle());
      return row ? row.data : null;
    },

    async saveRates(rates) {
      check(await db.from('app_state').upsert({ id: RATES_ID, data: rates, updated_at: new Date().toISOString() }));
    },

    async getPins() {
      const rows = check(await db.from('staff_pins').select('role, salt, hash')) ?? [];
      return Object.fromEntries(rows.map((r: { role: string; salt: string; hash: string }) => [r.role, { salt: r.salt, hash: r.hash }]));
    },

    async setPin(role, record) {
      check(await db.from('staff_pins').upsert({ role, salt: record.salt, hash: record.hash, updated_at: new Date().toISOString() }));
    },

    async createSession(tokenHash, rec) {
      check(await db.from('staff_sessions').insert({ token_hash: tokenHash, role: rec.role, name: rec.name, expires_at: rec.expiresAt }));
      // De paso se limpian las vencidas.
      await db.from('staff_sessions').delete().lt('expires_at', new Date().toISOString());
    },

    async getSession(tokenHash) {
      const row = check(await db.from('staff_sessions').select('role, name, expires_at').eq('token_hash', tokenHash).maybeSingle());
      return row ? ({ role: row.role, name: row.name, expiresAt: row.expires_at } as StaffSessionRecord) : null;
    },

    async deleteSession(tokenHash) {
      check(await db.from('staff_sessions').delete().eq('token_hash', tokenHash));
    },

    async getAttempts(key) {
      const row = check(await db.from('pin_attempts').select('failures, locked_until').eq('key', key).maybeSingle());
      return row ? { failures: row.failures, lockedUntil: row.locked_until } : null;
    },

    async setAttempts(key, value) {
      if (!value) {
        check(await db.from('pin_attempts').delete().eq('key', key));
        return;
      }
      check(await db.from('pin_attempts').upsert({ key, failures: value.failures, locked_until: value.lockedUntil }));
    },

    async findCommand(id) {
      const row = check(await db.from('command_log').select('ok, result').eq('command_id', id).maybeSingle());
      return row ? { ok: row.ok, result: row.result } : null;
    },

    async logCommand(entry) {
      const res = await db.from('command_log').insert({
        command_id: entry.id,
        actor: entry.actor,
        name: entry.name,
        args: entry.args,
        ok: entry.ok,
        result: entry.result,
      });
      // Un reintento del mismo comando ya quedó registrado: no es un error.
      if (res.error && res.error.code !== '23505') throw new Error(res.error.message);
    },

    async listPushSubs() {
      const rows = check(await db.from('push_subscriptions').select('endpoint, keys, role, client_id')) ?? [];
      return rows.map((r: { endpoint: string; keys: PushSub['keys']; role: PushSub['role']; client_id: string | null }) => ({
        endpoint: r.endpoint,
        keys: r.keys,
        role: r.role,
        clientId: r.client_id,
      }));
    },

    async savePushSub(sub) {
      check(
        await db
          .from('push_subscriptions')
          .upsert({ endpoint: sub.endpoint, keys: sub.keys, role: sub.role, client_id: sub.clientId, created_at: new Date().toISOString() })
      );
    },

    async deletePushSub(endpoint) {
      check(await db.from('push_subscriptions').delete().eq('endpoint', endpoint));
    },
  };
}
