import React, { useMemo, useState } from 'react';
import {
  BellRing,
  Cake,
  CalendarClock,
  CheckCheck,
  Gift,
  MessageSquare,
  Send,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { QUICK_CHAT_QUESTIONS } from '../data/catalog';
import type { MessageCategory } from '../types';

const FILTERS: Array<{ id: 'todos' | MessageCategory; label: string }> = [
  { id: 'todos', label: 'Todos' },
  { id: 'vehiculo_listo', label: '¡Listo!' },
  { id: 'reserva', label: 'Reservas' },
  { id: 'premio', label: 'Premios' },
  { id: 'cumpleanos', label: 'Cumpleaños' },
  { id: 'tienda', label: 'Tienda' },
  { id: 'cobro', label: 'Cobros' },
  { id: 'chat', label: 'Chat' },
];

function formatRelative(iso: string): string {
  const diffMin = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (diffMin < 1) return 'Ahora';
  if (diffMin < 60) return `Hace ${diffMin} min`;
  const h = Math.floor(diffMin / 60);
  if (h < 24) return `Hace ${h} h`;
  return new Date(iso).toLocaleDateString('es-VE', { day: '2-digit', month: 'short' });
}

export const MessagesScreen: React.FC = () => {
  const {
    messages,
    unreadCount,
    markMessageRead,
    markAllMessagesRead,
    sendChatMessage,
    pushPermission,
    enablePushNotifications,
    triggerPushAlert,
  } = useApp();

  const [filter, setFilter] = useState<'todos' | MessageCategory>('todos');
  const [draft, setDraft] = useState('');

  const filtered = useMemo(() => {
    if (filter === 'todos') return messages;
    return messages.filter((m) => m.category === filter);
  }, [messages, filter]);

  const handleSend = (text: string) => {
    if (!text.trim()) return;
    sendChatMessage(text);
    setDraft('');
    if (filter !== 'todos' && filter !== 'chat') {
      setFilter('chat');
    }
  };

  const getIcon = (cat: MessageCategory) => {
    switch (cat) {
      case 'vehiculo_listo':
        return <BellRing className="w-4 h-4 text-emerald-400" />;
      case 'reserva':
        return <CalendarClock className="w-4 h-4 text-red-400" />;
      case 'premio':
        return <Gift className="w-4 h-4 text-amber-400" />;
      case 'cumpleanos':
        return <Cake className="w-4 h-4 text-pink-400" />;
      case 'promo':
        return <Sparkles className="w-4 h-4 text-sky-400" />;
      default:
        return <MessageSquare className="w-4 h-4 text-zinc-300" />;
    }
  };

  return (
    <div className="px-3.5 py-3.5 space-y-3.5">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="font-display font-bold text-[20px] text-white leading-tight">
            Mensajes & Alertas
          </h1>
          <p className="text-[11px] text-zinc-400 mt-0.5">
            {unreadCount > 0 ? `${unreadCount} sin leer` : 'Todo al día'}
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            onClick={markAllMessagesRead}
            className="px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-[10.5px] font-semibold text-zinc-300 flex items-center gap-1 shrink-0"
          >
            <CheckCheck className="w-3.5 h-3.5 text-red-400" />
            Leer todo
          </button>
        )}
      </div>

      {/* Panel compacto de estado Push */}
      <div className="rounded-2xl bg-[#121216] border border-zinc-800 p-3 flex items-center justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              className={`h-2 w-2 rounded-full ${
                pushPermission === 'granted' ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
            <span className="text-[11.5px] font-bold text-white">
              {pushPermission === 'granted'
                ? 'Notificaciones Push activas'
                : 'Notificaciones Push pendientes'}
            </span>
          </div>
          <p className="text-[10px] text-zinc-400 mt-0.5">
            Listo para enlazar FCM / OneSignal en producción.
          </p>
        </div>

        {pushPermission === 'granted' ? (
          <button
            onClick={() =>
              triggerPushAlert(
                '🚗 ¡Tu vehículo está listo!',
                'Tu Toyota Corolla (AB123CD) ya está brillante en Extreme Kart Pro. ¡Te esperamos!',
                'vehiculo_listo'
              )
            }
            className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[10.5px] font-bold shrink-0"
          >
            Probar
          </button>
        ) : (
          <button
            onClick={() => void enablePushNotifications()}
            className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[10.5px] font-bold shrink-0"
          >
            Activar
          </button>
        )}
      </div>

      {/* Filtros */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {FILTERS.map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap border transition-all ${
                active
                  ? 'bg-red-600 border-red-500 text-white'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {/* Chat rápido */}
      <div className="rounded-2xl bg-[#121216] border border-zinc-800 p-3 space-y-2.5">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {QUICK_CHAT_QUESTIONS.map((q) => (
            <button
              key={q}
              onClick={() => handleSend(q)}
              className="px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-700/80 hover:border-red-500/50 text-[10px] text-zinc-300 whitespace-nowrap"
            >
              {q}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSend(draft);
            }}
            placeholder="Escribe al equipo de Extreme Kart Pro..."
            className="flex-1 rounded-xl bg-black/50 border border-zinc-700 px-3 py-2 text-[12px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500"
          />
          <button
            onClick={() => handleSend(draft)}
            disabled={!draft.trim()}
            aria-label="Enviar mensaje"
            className="h-9 w-9 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-40 text-white flex items-center justify-center shrink-0 transition-colors"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Lista de mensajes */}
      <div className="space-y-2">
        {filtered.map((msg) => {
          const isUser = msg.sender === 'cliente';
          return (
            <article
              key={msg.id}
              onClick={() => markMessageRead(msg.id)}
              className={`rounded-2xl border p-3 cursor-pointer transition-all ${
                isUser
                  ? 'bg-red-950/30 border-red-500/35 ml-6'
                  : msg.read
                  ? 'bg-[#121216] border-zinc-800/80'
                  : 'bg-[#17171d] border-red-500/45 shadow-[0_0_18px_-8px_rgba(239,68,68,0.45)]'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {!isUser && (
                  <div className="h-8 w-8 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center shrink-0 mt-0.5">
                    {getIcon(msg.category)}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[12.5px] font-bold text-white leading-tight truncate flex items-center gap-1.5">
                      {!msg.read && <span className="h-1.5 w-1.5 rounded-full bg-red-500 shrink-0" />}
                      {msg.title}
                    </h3>
                    <span className="text-[9.5px] text-zinc-500 shrink-0">
                      {formatRelative(msg.timestamp)}
                    </span>
                  </div>
                  <p className="text-[11.5px] text-zinc-300 leading-relaxed mt-1">{msg.body}</p>
                </div>
              </div>
            </article>
          );
        })}

        {filtered.length === 0 && (
          <div className="rounded-2xl bg-zinc-900/40 border border-zinc-800 p-6 text-center text-[12px] text-zinc-400">
            Sin mensajes en esta categoría.
          </div>
        )}
      </div>
    </div>
  );
};
