import { useEffect, useState } from 'react';
import { Clock, Pause } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';

export function TurnCountdown() {
  const turnDeadline = useGameStore((s) => s.gameState?.turnDeadline ?? null);
  const pausedRemainingMs = useGameStore((s) => s.gameState?.pausedRemainingMs ?? null);
  const [secLeft, setSecLeft] = useState<number | null>(null);

  useEffect(() => {
    if (pausedRemainingMs !== null) {
      setSecLeft(Math.ceil(pausedRemainingMs / 1000));
      return;
    }
    if (turnDeadline === null) {
      setSecLeft(null);
      return;
    }
    const update = () => {
      const ms = Math.max(0, turnDeadline - Date.now());
      setSecLeft(Math.ceil(ms / 1000));
    };
    update();
    const id = window.setInterval(update, 250);
    return () => window.clearInterval(id);
  }, [turnDeadline, pausedRemainingMs]);

  if (secLeft === null) return null;
  const isPaused = pausedRemainingMs !== null;
  const urgent = !isPaused && secLeft <= 10;

  return (
    <div
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-extrabold tabular-nums transition-colors ${
        isPaused
          ? 'border-amber-300 bg-amber-50 text-amber-800'
          : urgent
          ? 'border-red-400 bg-red-100 text-red-700 animate-zw-pulse'
          : 'border-wood-300 bg-white text-wood-800'
      }`}
      title={isPaused ? 'Đồng hồ tạm dừng khi đang diễn hoạt' : 'Thời gian lượt còn lại'}
    >
      {isPaused ? <Pause className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
      <span>{secLeft}s</span>
    </div>
  );
}
