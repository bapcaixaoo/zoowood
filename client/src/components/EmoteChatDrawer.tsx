import { useEffect, useRef, useState } from 'react';
import { Send, X } from 'lucide-react';
import { EMOTE_LIST, getPlayerColorMeta, type SanitizedGameState } from '@zoowood/shared';
import { useGameStore } from '../store/useGameStore';
import { audio } from '../lib/audio';

const EMPTY_LOGS: SanitizedGameState['logs'] = [];

export function EmoteChatDrawer({
  onSendChat,
  onSendEmote,
}: {
  onSendChat: (text: string) => void;
  onSendEmote: (key: string) => void;
}) {
  const open = useGameStore((s) => s.chatOpen);
  const setOpen = useGameStore((s) => s.setChatOpen);
  const logs = useGameStore((s) => s.gameState?.logs) ?? EMPTY_LOGS;
  const [text, setText] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, logs.length]);

  if (!open) return null;

  return (
    <aside className="animate-zw-pop fixed bottom-0 right-0 top-11 z-40 flex w-80 max-w-[92vw] flex-col border-l-2 border-wood-300 bg-wood-50 shadow-card-lift">
      <div className="flex items-center justify-between border-b border-wood-200 px-3 py-2">
        <span className="font-display text-sm font-extrabold text-wood-900">
          Chat & Nhật Ký ({logs.length}/60)
        </span>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-lg p-1 text-wood-600 hover:bg-wood-200"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Quick Emotes */}
      <div className="grid grid-cols-5 gap-1 border-b border-wood-200 bg-white/70 p-2">
        {EMOTE_LIST.map((em) => (
          <button
            key={em.key}
            type="button"
            title={em.label}
            onClick={() => {
              audio.play('select_004');
              onSendEmote(em.key);
            }}
            className="flex h-9 items-center justify-center rounded-xl border border-wood-200 bg-white transition-transform hover:scale-110 hover:border-amber-400 active:scale-95"
          >
            <img
              src={`/assets/emotes/${em.file}`}
              alt={em.label}
              className="h-6 w-6 object-contain"
            />
          </button>
        ))}
      </div>

      {/* Logs */}
      <div className="zw-scroll flex-1 space-y-1.5 overflow-y-auto p-2.5 text-xs">
        {logs.map((entry) => {
          if (entry.kind === 'system') {
            return (
              <div
                key={entry.id}
                className="rounded-xl bg-wood-200/60 px-2.5 py-1.5 text-[11px] font-medium text-wood-700"
              >
                {entry.text}
              </div>
            );
          }
          const col = getPlayerColorMeta(entry.senderColorId ?? 'coral');
          return (
            <div key={entry.id} className="rounded-xl border border-wood-200 bg-white px-2.5 py-1.5">
              <span className="font-extrabold" style={{ color: col.hex }}>
                {entry.senderName}:{' '}
              </span>
              <span className="text-wood-800">{entry.text}</span>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {/* Chat input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const trimmed = text.trim();
          if (!trimmed) return;
          onSendChat(trimmed);
          setText('');
        }}
        className="flex gap-1.5 border-t border-wood-200 bg-white p-2"
      >
        <input
          type="text"
          maxLength={200}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Nhắn tin nhanh..."
          className="flex-1 rounded-xl border border-wood-300 bg-wood-50 px-2.5 py-1.5 text-xs font-medium text-wood-900 outline-none focus:border-emerald-500"
        />
        <button
          type="submit"
          className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-white hover:bg-emerald-500"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </aside>
  );
}
