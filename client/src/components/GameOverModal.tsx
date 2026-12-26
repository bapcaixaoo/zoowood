import { ZOO_CARD_MAP } from '@zoowood/shared';
import { Crown, Home, RotateCcw } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';

export function GameOverModal() {
  const snapshot = useGameStore((s) => s.snapshot);
  const thumbs = useGameStore((s) => s.thumbnails);
  const requestRematch = useGameStore((s) => s.requestRematch);
  const leaveToHome = useGameStore((s) => s.leaveToHome);

  if (!snapshot || snapshot.phase !== 'finished' || !snapshot.gameOver) return null;
  const { winnerSeat, players, reason } = snapshot.gameOver;
  const mySeat = snapshot.mySeat;

  const title =
    winnerSeat === null
      ? 'Hòa Nhau!'
      : winnerSeat === mySeat
        ? 'Chiến Thắng Rực Rỡ!'
        : 'Chúc May Mắn Lần Sau!';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
      <div className="w-full max-w-xl rounded-3xl bg-white/95 border-2 border-amber-300 shadow-2xl p-5 text-slate-800">
        <div className="text-center mb-4">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 border border-amber-300 px-3 py-1 text-xs font-black text-amber-800 mb-2">
            <Crown className="w-4 h-4" />
            <span>
              {reason === 'both_legendaries'
                ? 'Cả 2 Linh Vật Huyền Thoại đã có chủ'
                : 'Bộ Chăm Sóc đã cạn lần thứ 2'}
            </span>
          </div>
          <h2 className="text-2xl font-black text-emerald-900">{title}</h2>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-4">
          {players.map((p) => {
            const isWin = winnerSeat === p.seat;
            return (
              <div
                key={p.sessionId}
                className={`rounded-2xl p-3 border-2 ${
                  isWin ? 'bg-amber-50 border-amber-400' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center gap-2 mb-2">
                  {thumbs[`avatar:${p.avatarId}`] && (
                    <img
                      src={thumbs[`avatar:${p.avatarId}`]}
                      alt={p.name}
                      className="w-11 h-11 rounded-xl bg-white border border-slate-200 object-contain"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="font-black text-sm truncate flex items-center gap-1">
                      {isWin && <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                      <span className="truncate">{p.name}</span>
                    </div>
                    <div className="text-xs text-slate-500 font-bold">{p.animalCount} thú</div>
                  </div>
                </div>

                <div className="text-xs space-y-1 bg-white rounded-xl p-2 border border-slate-200">
                  <div className="flex justify-between">
                    <span>Điểm thú:</span>
                    <strong>{p.baseVp} VP</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Chăm thú xuất sắc:</span>
                    <strong className="text-emerald-700">+{p.bestKeeperBonus} VP</strong>
                  </div>
                  <div className="flex justify-between border-t pt-1 text-sm font-black text-amber-700">
                    <span>Tổng điểm:</span>
                    <span>{p.totalVp} VP</span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1 mt-2">
                  {p.capturedAnimals.slice(0, 10).map((cid, i) => (
                    <img
                      key={`${cid}_${i}`}
                      src={thumbs[`pet:${cid}`] || ''}
                      alt={ZOO_CARD_MAP[cid]?.name || cid}
                      title={ZOO_CARD_MAP[cid]?.name || cid}
                      className="w-7 h-7 rounded-lg bg-white border border-emerald-200 object-contain"
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex justify-center gap-2.5">
          <button
            onClick={requestRematch}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 text-sm font-extrabold shadow"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Đấu Lại</span>
          </button>
          <button
            onClick={leaveToHome}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 px-5 py-2.5 text-sm font-extrabold"
          >
            <Home className="w-4 h-4" />
            <span>Trang Chủ</span>
          </button>
        </div>
      </div>
    </div>
  );
}
