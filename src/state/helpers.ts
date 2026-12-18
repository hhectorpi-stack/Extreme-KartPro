import type {
  AppMessage,
  AuditLogEntry,
  CashTransaction,
  ClientRecord,
  MessageAudience,
  MessageCategory,
} from '../types';
import { MAX_AUDIT_ENTRIES, MAX_MESSAGES, type ActionMeta, type AppData } from './types';

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}

export function auditEntry(
  meta: ActionMeta,
  suffix: string,
  entry: Omit<AuditLogEntry, 'id' | 'timestamp' | 'actorName' | 'actorRole'>
): AuditLogEntry {
  return {
    id: `${meta.id}:aud:${suffix}`,
    timestamp: meta.now,
    actorName: meta.actor.name,
    actorRole: meta.actor.role,
    ...entry,
  };
}

export function prependAudit(state: AppData, entries: AuditLogEntry[]): AuditLogEntry[] {
  if (entries.length === 0) return state.auditLog;
  return [...entries, ...state.auditLog].slice(0, MAX_AUDIT_ENTRIES);
}

interface MessageInput {
  category: MessageCategory;
  title: string;
  body: string;
  audience: MessageAudience;
  clientId?: string;
  bookingId?: string;
  sender?: AppMessage['sender'];
  read?: boolean;
}

export function makeMessage(meta: ActionMeta, suffix: string, m: MessageInput): AppMessage {
  return {
    id: `${meta.id}:msg:${suffix}`,
    timestamp: meta.now,
    read: m.read ?? false,
    sender: m.sender ?? 'sistema',
    category: m.category,
    title: m.title,
    body: m.body,
    audience: m.audience,
    clientId: m.clientId,
    bookingId: m.bookingId,
  };
}

/** Mensaje para un cliente concreto (no se crea si no hay cliente). */
export function clientMessage(
  meta: ActionMeta,
  suffix: string,
  clientId: string | null | undefined,
  m: Omit<MessageInput, 'audience' | 'clientId'>
): AppMessage[] {
  return clientId ? [makeMessage(meta, suffix, { ...m, audience: 'client', clientId })] : [];
}

export function staffMessage(meta: ActionMeta, suffix: string, m: Omit<MessageInput, 'audience' | 'clientId'>): AppMessage {
  return makeMessage(meta, suffix, { ...m, audience: 'staff' });
}

export function prependMessages(state: AppData, msgs: AppMessage[]): AppMessage[] {
  if (msgs.length === 0) return state.messages;
  return [...msgs, ...state.messages].slice(0, MAX_MESSAGES);
}

export function makeCashTx(
  meta: ActionMeta,
  suffix: string,
  tx: Omit<CashTransaction, 'id' | 'timestamp' | 'operatorName'>
): CashTransaction {
  return { id: `${meta.id}:tx:${suffix}`, timestamp: meta.now, operatorName: meta.actor.name, ...tx };
}

export function mapClient(
  clients: ClientRecord[],
  clientId: string | null | undefined,
  fn: (c: ClientRecord) => ClientRecord
): ClientRecord[] {
  if (!clientId) return clients;
  return clients.map((c) => (c.id === clientId ? fn(c) : c));
}
