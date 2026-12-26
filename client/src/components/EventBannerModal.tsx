import { CARE_COLORS, isNormalCard } from '@zoowood/shared';
import { useGameStore } from '../store/useGameStore';
import { audio } from '../lib/audio';
import { ZooCardArt } from './AssetArt';

export function EventBannerModal({
  onSubmitChoice,
}: {
  onSubmitChoice: (cardId: string) => void;
}) {
  const gameState = useGameStore((s) => s.gameState);
  const playerId = useGameStore((s) => s.playerId);

  if (!gameState || gameState.phase !== 'event_prompt' || !gameState.activeEvent) {
    return null;
  }

  const ev = gameState.activeEvent;
  const me = gameState.players.find((p) => p.id === playerId);
  const needMyChoice =
    Boolean(playerId) &&
    ev.pendingPlayerIds.includes(playerId!) &&
    !ev.submittedPlayerIds.includes(playerId!);
  const isImmune = Boolean(playerId) && ev.immunePlayerIds.includes(playerId!);
  const alreadySubmitted =
    Boolean(playerId) && ev.submittedPlayerIds.includes(playerId!);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/45 p-3">
      <div className="animate-zw-pop w-full max-w-lg rounded-3xl border-2 border-amber-400 bg-wood-50 p-4 shadow-card-lift">
        <div className="flex items-center gap-3 border-b border-wood-200 pb-3">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-amber-300 bg-amber-50">
            <ZooCardArt card={ev.card} className="h-14 w-14" />
          </div>
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-700">
              Sự Kiện Sở Thú!
            </div>
            <h2 className="font-display text-xl font-extrabold text-wood-900">
              {ev.card.name}
            </h2>
            <p className="text-xs font-semibold text-wood-700">{ev.summaryText}</p>
          </div>
        </div>

        {isImmune && (
          <div className="mt-3 rounded-xl border border-sky-300 bg-sky-50 px-3 py-2 text-center text-xs font-extrabold text-sky-800">
            🛡️ Bạn có Tượng Hộ Mệnh nên được miễn nhiễm sự kiện này!
          </div>
        )}

        {alreadySubmitted && (
          <div className="mt-3 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-center text-xs font-extrabold text-emerald-800">
            Đã gửi lựa chọn bí mật! Chờ đối thủ hoàn tất...
          </div>
        )}

        {needMyChoice && me?.hand && (
          <div className="mt-3">
            <div className="mb-2 text-center text-xs font-extrabold text-wood-800">
              {ev.card.eventEffect === 'rainstorm'
                ? 'Chọn 1 lá bài trên tay để bỏ:'
                : 'Bí mật chọn 1 lá bài trên tay tặng đối thủ:'}
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {me.hand.map((c) => {
                if (!isNormalCard(c)) return null;
                const m = CARE_COLORS[c.color];
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      audio.playRandomCardPlace();
                      onSubmitChoice(c.id);
                    }}
                    className="flex h-20 w-14 flex-col items-center justify-between rounded-xl border-2 p-1 shadow-sm transition-transform hover:-translate-y-1 hover:ring-2 hover:ring-amber-500"
                    style={{ backgroundColor: m.bgHex, borderColor: m.borderHex }}
                  >
                    <span className="text-[10px] font-black" style={{ color: m.darkHex }}>
                      {m.symbol}
                    </span>
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-full font-display text-lg font-black text-white"
                      style={{ backgroundColor: m.hex }}
                    >
                      {c.value}
                    </span>
                    <span className="text-[9px] font-bold" style={{ color: m.darkHex }}>
                      {m.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
