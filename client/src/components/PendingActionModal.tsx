import { useState } from 'react';
import { ZOO_CARD_MAP, type CareCard, type CardSuit } from '@zoowood/shared';
import { Dices, Shield, Sparkles } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';

const SUIT_BG: Record<CardSuit, string> = {
  red: 'bg-rose-500 border-rose-700 text-white',
  blue: 'bg-sky-500 border-sky-700 text-white',
  green: 'bg-emerald-500 border-emerald-700 text-white',
  orange: 'bg-amber-500 border-amber-700 text-white',
  purple: 'bg-purple-500 border-purple-700 text-white',
};

function MiniCardButton({ card, selected, onClick }: { card: CareCard; selected?: boolean; onClick: () => void }) {
  if (card.kind !== 'number') return null;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-13 w-11 rounded-xl border-2 border-b-[4px] font-cute font-extrabold text-base shadow transition-transform ${
        SUIT_BG[card.suit]
      } ${selected ? '-translate-y-1.5 ring-4 ring-yellow-300' : 'hover:-translate-y-0.5'}`}
    >
      {card.value}
    </button>
  );
}

export function PendingActionModal() {
  const snapshot = useGameStore((s) => s.snapshot);
  const sessionId = useGameStore((s) => s.sessionId);
  const resolveRollGear = useGameStore((s) => s.resolveRollGear);
  const resolveFailChoice = useGameStore((s) => s.resolveFailChoice);
  const resolveEventChoice = useGameStore((s) => s.resolveEventChoice);
  const [rerollPick, setRerollPick] = useState<number[]>([]);

  if (!snapshot?.pending) return null;
  const p = snapshot.pending;

  // Compact bottom-center panel so players keep seeing the 3D dice & arena
  if (p.phase === 'reroll_or_boost') {
    if (p.actorSessionId !== sessionId) {
      return (
        <div className="fixed bottom-4 inset-x-0 z-40 flex justify-center pointer-events-none">
          <div className="rounded-2xl bg-white/95 border border-amber-300 px-5 py-2.5 shadow-xl text-xs font-extrabold text-amber-800">
            Đối thủ đang cân nhắc dùng Trang Bị...
          </div>
        </div>
      );
    }
    const total = p.dice.reduce((a, b) => a + b, 0) + p.permanentBonus + p.tempBonus;
    const toggleDie = (idx: number) => {
      setRerollPick((prev) =>
        prev.includes(idx) ? prev.filter((i) => i !== idx) : prev.length < 2 ? [...prev, idx] : prev,
      );
    };
    return (
      <div className="fixed bottom-4 inset-x-0 z-40 flex justify-center px-3">
        <div className="w-full max-w-xl rounded-2xl bg-white/95 border-2 border-amber-400 shadow-2xl p-3.5 text-slate-800">
          <div className="flex items-center justify-between mb-2">
            <div className="text-sm font-black text-amber-900 inline-flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>Dùng Trang Bị 1 lần?</span>
            </div>
            <div className="text-xs font-extrabold text-rose-600">
              Tổng: {total} / {p.threshold}
            </div>
          </div>

          <div className="flex items-center justify-center gap-2 mb-3">
            {p.dice.map((val, i) => {
              const sel = rerollPick.includes(i);
              return (
                <button
                  key={i}
                  onClick={() => p.canReroll && toggleDie(i)}
                  className={`relative w-11 h-11 rounded-xl border-2 transition-transform ${
                    sel
                      ? 'border-amber-500 bg-amber-100 -translate-y-1 shadow-md'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <img
                    src={`/assets/board/dieWhite_border${val}.png`}
                    alt={`${val}`}
                    className="w-full h-full object-contain p-0.5"
                  />
                  {sel && (
                    <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-amber-500 text-white text-[9px] font-black flex items-center justify-center">
                      ↻
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap justify-center gap-2">
            {p.canReroll && (
              <button
                onClick={() => {
                  resolveRollGear('reroll', rerollPick);
                  setRerollPick([]);
                }}
                disabled={rerollPick.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-45 text-white px-3 py-1.5 text-xs font-extrabold"
              >
                <Dices className="w-3.5 h-3.5" />
                <span>Bí Ngô: Tung lại ({rerollPick.length}/2)</span>
              </button>
            )}
            {p.canBoost && (
              <button
                onClick={() => resolveRollGear('boost')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-extrabold"
              >
                <span>Chậu Mật Hoa: +2 điểm</span>
              </button>
            )}
            <button
              onClick={() => {
                setRerollPick([]);
                resolveRollGear('confirm');
              }}
              className="rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 px-3 py-1.5 text-xs font-extrabold"
            >
              Chốt kết quả
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (p.phase === 'discard_on_fail') {
    if (p.actorSessionId !== sessionId) {
      return (
        <div className="fixed bottom-4 inset-x-0 z-40 flex justify-center pointer-events-none">
          <div className="rounded-2xl bg-white/95 border border-rose-300 px-5 py-2.5 shadow-xl text-xs font-extrabold text-rose-700">
            Đối thủ đang chọn lá bỏ sau khi trượt...
          </div>
        </div>
      );
    }
    const played = snapshot.myHand.filter((c) => p.playedCardIds.includes(c.id));
    return (
      <div className="fixed bottom-4 inset-x-0 z-40 flex justify-center px-3">
        <div className="w-full max-w-xl rounded-2xl bg-white/95 border-2 border-rose-400 shadow-2xl p-3.5 text-center">
          <div className="text-sm font-black text-rose-700 mb-1">
            Trượt ({p.total}/{p.threshold}) — Chọn 1 lá để bỏ
          </div>
          <div className="flex flex-wrap justify-center gap-2 my-2">
            {played.map((c) => (
              <MiniCardButton
                key={c.id}
                card={c}
                onClick={() => resolveFailChoice(false, c.id)}
              />
            ))}
          </div>
          {p.canRescue && (
            <button
              onClick={() => resolveFailChoice(true)}
              className="mt-1 inline-flex items-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white px-4 py-1.5 text-xs font-extrabold"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Dùng Xuồng Cứu Hộ (giữ bài + rút 1)</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  // Event choice (tropical_rain / gift_exchange)
  const mustChoose = p.pendingSessionIds.includes(sessionId) && !p.submittedSessionIds.includes(sessionId);
  const eventDef = ZOO_CARD_MAP[p.eventCardId];
  return (
    <div className="fixed bottom-4 inset-x-0 z-40 flex justify-center px-3">
      <div className="w-full max-w-xl rounded-2xl bg-white/95 border-2 border-sky-400 shadow-2xl p-3.5 text-center">
        <div className="text-sm font-black text-sky-900 mb-1">
          {eventDef?.name}:{' '}
          {p.phase === 'event_discard' ? 'Chọn 1 lá trên tay để bỏ' : 'Bí mật chọn 1 lá tặng đối thủ'}
        </div>
        {mustChoose ? (
          <div className="flex flex-wrap justify-center gap-1.5 mt-2">
            {snapshot.myHand.map((c) => (
              <MiniCardButton key={c.id} card={c} onClick={() => resolveEventChoice(c.id)} />
            ))}
          </div>
        ) : (
          <div className="text-xs font-bold text-slate-500 py-1.5">Đang chờ đối thủ chọn...</div>
        )}
      </div>
    </div>
  );
}
