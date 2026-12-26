import { useEffect, useState } from 'react';
import { Timer } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';

export function TurnCountdown() {
  const turnDeadline = useGameStore((s) => s.snapshot?.turnDeadline ?? null);
  const pausedRemainingMs = useGameStore((s) => s.snapshot?.pausedRemainingMs ?? null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (turnDeadline === null) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [turnDeadline]);

  const remainMs =
    pausedRemainingMs !== null
      ? pausedRemainingMs
      : turnDeadline !== null
        ? Math.max(0, turnDeadline - now)
        : null;

  if (remainMs === null) return null;
  const secs = Math.ceil(remainMs / 1000);
  const urgent = secs <= 10 && pausedRemainingMs === null;

  return (
    <div
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-extrabold tabular-nums border ${
        pausedRemainingMs !== null
          ? 'bg-amber-100 text-amber-800 border-amber-300'
          : urgent
            ? 'bg-rose-500 text-white border-rose-600 animate-pulse'
            : 'bg-emerald-50 text-emerald-800 border-emerald-200'
      }`}
    >
      <Timer className="w-3.5 h-3.5" />
      <span>{pausedRemainingMs !== null ? `${secs}s (chờ)` : `${secs}s`}</span>
    </div>
  );
}
