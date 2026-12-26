import { useState, type FormEvent } from 'react';
import { EMOTES } from '@zoowood/shared';
import { Send, X } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';

export function EmotePopover({ onClose }: { onClose: () => void }) {
  const sendEmote = useGameStore((s) => s.sendEmote);
  return (
    <div className="fixed bottom-28 right-4 z-50 w-64 rounded-2xl bg-white/95 border border-emerald-200 shadow-xl p-3">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-extrabold text-emerald-900">Biểu Cảm 3D</span>
        <button onClick={onClose} className="p-0.5 rounded hover:bg-slate-100">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {EMOTES.map((e) => (
          <button
            key={e.id}
            onClick={() => sendEmote(e.id)}
            title={e.label}
            className="flex flex-col items-center justify-center rounded-xl p-1.5 hover:bg-amber-50 border border-transparent hover:border-amber-300 transition-transform hover:scale-105"
          >
            <img src={`/assets/emotes/${e.imageFile}`} alt={e.label} className="w-8 h-8 object-contain" />
          </button>
        ))}
      </div>
    </div>
  );
}

export function ChatDrawer({ onClose }: { onClose: () => void }) {
  const chat = useGameStore((s) => s.snapshot?.chat ?? []);
  const logs = useGameStore((s) => s.snapshot?.logs ?? []);
  const sendChat = useGameStore((s) => s.sendChat);
  const [tab, setTab] = useState<'chat' | 'log'>('chat');
  const [text, setText] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    sendChat(text);
    setText('');
  };

  return (
    <div className="fixed top-14 right-3 bottom-28 z-50 w-80 flex flex-col rounded-2xl bg-white/95 border border-emerald-200 shadow-2xl overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 bg-emerald-50 border-b border-emerald-200">
        <div className="flex gap-1">
          <button
            onClick={() => setTab('chat')}
            className={`px-2.5 py-1 rounded-lg text-xs font-extrabold ${
              tab === 'chat' ? 'bg-emerald-600 text-white' : 'text-emerald-800 hover:bg-emerald-100'
            }`}
          >
            Chat ({chat.length})
          </button>
          <button
            onClick={() => setTab('log')}
            className={`px-2.5 py-1 rounded-lg text-xs font-extrabold ${
              tab === 'log' ? 'bg-emerald-600 text-white' : 'text-emerald-800 hover:bg-emerald-100'
            }`}
          >
            Nhật ký ({logs.length})
          </button>
        </div>
        <button onClick={onClose} className="p-1 rounded-lg hover:bg-emerald-100">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-1.5 text-xs">
        {tab === 'chat' ? (
          chat.length === 0 ? (
            <div className="text-center text-slate-400 py-8">Chưa có tin nhắn nào.</div>
          ) : (
            chat.map((m) => (
              <div key={m.id} className="rounded-xl bg-slate-50 border border-slate-200 px-2.5 py-1.5">
                <span className="font-extrabold text-emerald-700">{m.name}: </span>
                <span className="text-slate-700">{m.text}</span>
              </div>
            ))
          )
        ) : logs.length === 0 ? (
          <div className="text-center text-slate-400 py-8">Chưa có sự kiện nào.</div>
        ) : (
          [...logs].reverse().map((l) => (
            <div
              key={l.id}
              className={`rounded-lg px-2.5 py-1 border text-[11px] font-medium ${
                l.tone === 'legendary'
                  ? 'bg-amber-50 border-amber-300 text-amber-900 font-bold'
                  : l.tone === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : l.tone === 'fail'
                      ? 'bg-rose-50 border-rose-200 text-rose-800'
                      : l.tone === 'event'
                        ? 'bg-sky-50 border-sky-200 text-sky-900'
                        : l.tone === 'gear'
                          ? 'bg-violet-50 border-violet-200 text-violet-900'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              {l.text}
            </div>
          ))
        )}
      </div>

      {tab === 'chat' && (
        <form onSubmit={handleSubmit} className="flex gap-1.5 p-2 border-t border-emerald-100 bg-white">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={160}
            placeholder="Nhập tin nhắn..."
            className="flex-1 rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs focus:outline-none focus:border-emerald-500"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      )}
    </div>
  );
}
