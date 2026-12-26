import { RotateCcw, Trophy } from 'lucide-react';
import { getPlayerColorMeta } from '@zoowood/shared';
import { useGameStore } from '../store/useGameStore';
import { PetAvatar } from './AssetArt';

export function GameOverModal({ onRematch }: { onRematch: () => void }) {
  const gameState = useGameStore((s) => s.gameState);
  const playerId = useGameStore((s) => s.playerId);

  if (!gameState || gameState.phase !== 'finished' || !gameState.scoreSummary) {
    return null;
  }

  const summary = gameState.scoreSummary;
  const isTie = summary.winnerId === 'tie';
  const iWon = summary.winnerId === playerId;
  const winner = isTie
    ? null
    : summary.players.find((p) => p.playerId === summary.winnerId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3">
      <div className="animate-zw-pop w-full max-w-lg rounded-3xl border-2 border-amber-400 bg-wood-50 p-5 text-center shadow-card-lift">
        <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 shadow-inner">
          <Trophy className="h-8 w-8" />
        </div>
        <div className="text-xs font-extrabold uppercase tracking-wider text-amber-700">
          {summary.reason === 'both_legendaries'
            ? 'Cả 2 Linh Vật Huyền Thoại đã bị thu phục'
            : 'Bộ bài Chăm Sóc đã cạn lần thứ 2'}
        </div>
        <h2 className="mt-1 font-display text-3xl font-extrabold text-wood-900">
          {isTie ? 'HÒA NHAU!' : iWon ? 'BẠN CHIẾN THẮNG!' : `${winner?.name} CHIẾN THẮNG!`}
        </h2>
        {summary.tieBreak && !isTie && (
          <div className="mt-1 text-xs font-bold text-emerald-700">
            (Bằng điểm VP — thắng nhờ nhiều Động Vật hơn!)
          </div>
        )}

        <div className="mt-4 space-y-2.5 text-left">
          {summary.players
            .slice()
            .sort((a, b) => b.totalVp - a.totalVp || b.animalCount - a.animalCount)
            .map((p) => {
              const col = getPlayerColorMeta(p.colorId);
              const isWinner = p.playerId === summary.winnerId;
              return (
                <div
                  key={p.playerId}
                  className={`flex items-center justify-between rounded-2xl border-2 bg-white p-3 ${
                    isWinner ? 'border-amber-500 ring-2 ring-amber-300/60' : 'border-wood-200'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-12 w-12 items-center justify-center rounded-xl"
                      style={{ backgroundColor: col.softBg }}
                    >
                      <PetAvatar assetFile={p.avatar} alt={p.name} className="h-10 w-10" />
                    </div>
                    <div>
                      <div className="font-display text-base font-extrabold text-wood-900">
                        {p.name} {p.playerId === playerId ? '(Bạn)' : ''}
                      </div>
                      <div className="text-[11px] font-semibold text-wood-600">
                        {p.animalVp} VP thú ({p.animalCount} con) +{' '}
                        <span className="text-emerald-700 font-extrabold">
                          {p.bestKeeperBonus} VP Chăm Thú
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-display text-2xl font-black text-wood-900 tabular-nums">
                      {p.totalVp}
                    </div>
                    <div className="text-[10px] font-extrabold uppercase text-wood-500">
                      Tổng VP
                    </div>
                  </div>
                </div>
              );
            })}
        </div>

        <button
          type="button"
          onClick={onRematch}
          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3 text-base font-extrabold text-white shadow-btn transition-transform hover:bg-emerald-500 active:translate-y-0.5"
        >
          <RotateCcw className="h-5 w-5" />
          Chơi Lại Ván Mới
        </button>
      </div>
    </div>
  );
}
