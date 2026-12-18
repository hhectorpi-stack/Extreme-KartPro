import React, { useMemo, useState } from 'react';
import { BellRing, Bot, Cake, CalendarClock, CheckCheck, Gift, MessageSquare, Send, ShoppingBag, Sparkles, Wallet } from 'lucide-react';
import { FlashMessage } from '../components/ui';
import { useApp } from '../context/app-context';
import { QUICK_CHAT_QUESTIONS } from '../data/catalog';
import { useFlash } from '../hooks/useFlash';
import { formatRelative } from '../lib/dates';
import type { MessageCategory } from '../types';

type Filter = 'todos' | MessageCategory;

const FILTERS: Array<{ id: Filter; label: string; client?: boolean }> = [
  { id: 'todos', label: 'Todos' },
  { id: 'vehiculo_listo', label: '¡Listo!', client: true },
  { id: 'reserva', label: 'Reservas' },
  { id: 'premio', label: 'Premios', client: true },
  { id: 'cobro', label: 'Cobros' },
  { id: 'tienda', label: 'Tienda' },
  { id: 'cumpleanos', label: 'Cumpleaños' },
  { id: 'promo', label: 'Promos' },
  { id: 'chat', label: 'Chat', client: true },
];

const ICONS: Partial<Record<MessageCategory, React.ReactNode>> = {
  vehiculo_listo: <BellRing className="w-4 h-4 text-emerald-400" />,
  reserva: <CalendarClock className="w-4 h-4 text-red-400" />,
  premio: <Gift className="w-4 h-4 text-amber-400" />,
  cumpleanos: <Cake className="w-4 h-4 text-pink-400" />,
  promo: <Sparkles className="w-4 h-4 text-sky-400" />,
  tienda: <ShoppingBag className="w-4 h-4 text-violet-300" />,
  cobro: <Wallet className="w-4 h-4 text-amber-300" />,
  chat: <Bot className="w-4 h-4 text-zinc-300" />,
};

/** Chat con el asistente automático (solo clientes). Hablar con una persona necesita servidor. */
const ChatBox: React.FC<{ onSent: () => void }> = ({ onSent }) => {
  const { sendChat } = useApp();
  const [draft, setDraft] = useState('');
  const { flash, report } = useFlash();

  const send = (text: string) => {
    if (report(sendChat(text))) {
      setDraft('');
      onSent();
    }
  };

  return (
    <div className="rounded-2xl bg-[#121216] border border-zinc-800 p-3 space-y-2.5">
      <div className="flex items-center gap-1.5 text-[12px] text-zinc-400">
        <Bot className="w-4 h-4 text-red-400" />
        Asistente automático: estado de tu vehículo, cola, pagos y horario.
      </div>
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
        {QUICK_CHAT_QUESTIONS.map((q) => (
          <button
            key={q}
            onClick={() => send(q)}
            className="px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-700/80 hover:border-red-500/50 text-[11.5px] text-zinc-300 whitespace-nowrap"
          >
            {q}
          </button>
        ))}
      </div>
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          send(draft);
        }}
      >
        <label htmlFor="chat-draft" className="sr-only">Mensaje</label>
        <input
          id="chat-draft"
          value={draft}
          maxLength={500}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Escribe tu pregunta…"
          className="flex-1 rounded-xl bg-black/50 border border-zinc-700 px-3 py-2 text-[13px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          aria-label="Enviar mensaje"
          className="h-9 w-9 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-40 text-white flex items-center justify-center shrink-0 transition-colors"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
      <FlashMessage flash={flash} />
    </div>
  );
};

export const MessagesScreen: React.FC = () => {
  const { messages, unreadCount, markMessageRead, markAllRead, pushPermission, enablePush, isStaff, me } = useApp();
  const [filter, setFilter] = useState<Filter>('todos');
  const filters = FILTERS.filter((f) => (isStaff ? !f.client : true));

  const filtered = useMemo(() => (filter === 'todos' ? messages : messages.filter((m) => m.category === filter)), [messages, filter]);

  return (
    <div className="px-3.5 py-3.5 space-y-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="font-display font-bold text-[20px] text-white leading-tight">Mensajes y alertas</h1>
          <p className="text-[12px] text-zinc-400 mt-0.5">{unreadCount > 0 ? `${unreadCount} sin leer` : 'Todo al día'}</p>
        </div>
        {unreadCount > 0 && (
          <button
            onClick={markAllRead}
            className="px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-[12px] font-semibold text-zinc-300 flex items-center gap-1 shrink-0"
          >
            <CheckCheck className="w-3.5 h-3.5 text-red-400" />
            Leer todo
          </button>
        )}
      </div>

      {pushPermission !== 'granted' && (
        <div className="rounded-2xl bg-[#121216] border border-zinc-800 p-3 flex items-center justify-between gap-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              <span className="text-[12.5px] font-bold text-white">
                {pushPermission === 'unsupported' ? 'Este navegador no muestra notificaciones' : 'Notificaciones desactivadas'}
              </span>
            </div>
            <p className="text-[11.5px] text-zinc-400 mt-0.5">Los avisos igual quedan guardados aquí.</p>
          </div>
          {pushPermission === 'default' && (
            <button onClick={() => void enablePush()} className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[12px] font-bold shrink-0">
              Activar
            </button>
          )}
        </div>
      )}

      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5" role="tablist" aria-label="Filtrar mensajes">
        {filters.map((f) => (
          <button
            key={f.id}
            role="tab"
            aria-selected={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={`px-3 py-1.5 rounded-full text-[12px] font-semibold whitespace-nowrap border transition-all ${
              filter === f.id ? 'bg-red-600 border-red-500 text-white' : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {me && (filter === 'todos' || filter === 'chat') && <ChatBox onSent={() => setFilter('chat')} />}

      <div className="space-y-2" data-tour="messages">
        {filtered.map((msg) => {
          const isUser = msg.sender === 'cliente';
          return (
            <article
              key={msg.id}
              className={`rounded-2xl border transition-all ${
                isUser
                  ? 'bg-red-950/30 border-red-500/35 ml-8'
                  : msg.read
                    ? 'bg-[#121216] border-zinc-800/80'
                    : 'bg-[#17171d] border-red-500/45 shadow-[0_0_18px_-8px_rgba(239,68,68,0.45)]'
              }`}
            >
              <button
                type="button"
                onClick={() => markMessageRead(msg.id)}
                className="w-full text-left p-3 flex items-start gap-2.5"
                aria-label={msg.read ? undefined : `${msg.title} (sin leer, toca para marcar leído)`}
              >
                {!isUser && (
                  <div className="h-8 w-8 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center shrink-0 mt-0.5">
                    {ICONS[msg.category] ?? <MessageSquare className="w-4 h-4 text-zinc-300" />}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[13px] font-bold text-white leading-tight truncate flex items-center gap-1.5">
                      {!msg.read && <span className="h-1.5 w-1.5 rounded-full bg-red-500 shrink-0" />}
                      {msg.title}
                    </h3>
                    <span className="text-[11px] text-zinc-500 shrink-0">{formatRelative(msg.timestamp)}</span>
                  </div>
                  <p className="text-[12.5px] text-zinc-300 leading-relaxed mt-1">{msg.body}</p>
                </div>
              </button>
            </article>
          );
        })}
        {filtered.length === 0 && (
          <div className="rounded-2xl bg-zinc-900/40 border border-zinc-800 p-6 text-center text-[13px] text-zinc-400">Sin mensajes en esta categoría.</div>
        )}
      </div>
    </div>
  );
};
