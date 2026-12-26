import { useEffect, useState } from 'react';
import { APPROACH_META, CARE_COLORS, isNormalCard } from '@zoowood/shared';
import { useGameStore } from '../store/useGameStore';
import { audio } from '../lib/audio';
import { ZooCardArt } from './AssetArt';

export function CaptureOverlay({
  onUsePumpkin,
  onUseNectar,
  onUseCanoe,
  onConfirm,
  onFailDiscard,
}: {
  onUsePumpkin: (indices: number[]) => void;
  onUseNectar: () => void;
  onUseCanoe: () => void;
  onConfirm: () => void;
  onFailDiscard: (cardId: string) => void;
}) {
  const gameState = useGameStore((s) => s.gameState);
  const playerId = useGameStore((s) => s.playerId);
  const [rerollPick, setRerollPick] = useState<number[]>([]);
  const [rollingVisual, setRollingVisual] = useState(false);

  const phase = gameState?.phase;
  const cap = gameState?.activeCapture;

  useEffect(() => {
    setRerollPick([]);
  }, [cap?.dice.join(','), phase]);

  useEffect(() => {
    if (phase === 'rolling' && cap && !cap.success) {
      setRollingVisual(true);
      const id = window.setTimeout(() => setRollingVisual(false), 680);
      return () => window.clearTimeout(id);
    }
    setRollingVisual(false);
  }, [phase, cap?.targetSlotIndex]);

  if (!cap || (phase !== 'rolling' && phase !== 'capture_decision' && phase !== 'fail_discard')) {
    return null;
  }

  const isActor = cap.playerId === playerId;
  const actor = gameState!.players.find((p) => p.id === cap.playerId);
  const apMeta = APPROACH_META[cap.approach];
  const diceSum = cap.dice.reduce((a, b) => a + b, 0);

  const toggleDiePick = (idx: number) => {
    if (!isActor || phase !== 'capture_decision' || !cap.canUsePumpkin) return;
    audio.play('select_004');
    setRerollPick((prev) => {
      if (prev.includes(idx)) return prev.filter((i) => i !== idx);
      if (prev.length >= 2) return [prev[1], idx];
      return [...prev, idx];
    });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/45 p-3">
      <div className="animate-zw-pop w-full max-w-xl rounded-3xl border-2 border-wood-300 bg-wood-50 p-4 shadow-card-lift">
        {/* Header */}
        <div className="flex items-center gap-3 border-b border-wood-200 pb-3">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-amber-300 bg-white">
            <ZooCardArt card={cap.targetCard} className="h-14 w-14" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-wood-500">
              {actor?.name} đang tương tác • {apMeta.label}
            </div>
            <h2 className="truncate font-display text-xl font-extrabold text-wood-900">
              {cap.targetCard.name}
            </h2>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs font-bold">
              <span
                className="rounded-full px-2 py-0.5"
                style={{ backgroundColor: apMeta.bg, color: apMeta.color }}
              >
                Ngưỡng cần: {cap.threshold}
              </span>
              {cap.permanentBonus > 0 && (
                <span className="rounded-full bg-sky-100 px-2 py-0.5 text-sky-800">
                  Trang bị: +{cap.permanentBonus}
                </span>
              )}
              {cap.nectarBonus > 0 && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-800">
                  Mật Hoa: +{cap.nectarBonus}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Dice Tray */}
        <div className="my-4 rounded-2xl border-2 border-wood-200 bg-white p-3">
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {cap.dice.map((val, idx) => {
              const picked = rerollPick.includes(idx);
              const wasRerolled = cap.rerolledIndices.includes(idx);
              const dieSrc = `/assets/board/${
                picked || wasRerolled ? `dieRed_border${val}.png` : `dieWhite_border${val}.png`
              }`;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => toggleDiePick(idx)}
                  disabled={!isActor || phase !== 'capture_decision' || !cap.canUsePumpkin}
                  className={`relative rounded-xl transition-transform ${
                    rollingVisual ? 'animate-zw-dice' : ''
                  } ${
                    picked
                      ? '-translate-y-1 scale-110 ring-2 ring-rose-500'
                      : isActor && phase === 'capture_decision' && cap.canUsePumpkin
                      ? 'cursor-pointer hover:scale-105'
                      : 'cursor-default'
                  }`}
                  title={
                    isActor && phase === 'capture_decision' && cap.canUsePumpkin
                      ? 'Nhấn để chọn tung lại bằng Bí Ngô May Mắn'
                      : undefined
                  }
                >
                  <img
                    src={dieSrc}
                    alt={`Xúc xắc ${val}`}
                    className="h-14 w-14 object-contain drop-shadow-sm"
                  />
                  {picked && (
                    <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded bg-rose-600 px-1 text-[9px] font-black text-white">
                      Đổi
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex items-center justify-center gap-3 text-sm font-extrabold">
            <span className="text-wood-600">
              Xúc xắc: {diceSum}
              {cap.permanentBonus + cap.nectarBonus > 0
                ? ` + ${cap.permanentBonus + cap.nectarBonus}`
                : ''}
            </span>
            <span className="text-wood-400">=</span>
            <span
              className={`rounded-full px-3 py-0.5 text-base font-black ${
                cap.success
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-rose-100 text-rose-700'
              }`}
            >
              {cap.total} / {cap.threshold}
            </span>
            <span
              className={`font-display text-sm font-black ${
                cap.success ? 'text-emerald-700' : 'text-rose-600'
              }`}
            >
              {rollingVisual
                ? 'Đang tung...'
                : cap.success
                ? 'THÀNH CÔNG!'
                : 'CHƯA ĐỦ ĐIỂM'}
            </span>
          </div>

          {cap.lastActionLabel && (
            <div className="mt-1.5 text-center text-[11px] font-bold text-wood-500">
              {cap.lastActionLabel}
            </div>
          )}
        </div>

        {/* One-shot Gear Controls during capture_decision */}
        {phase === 'capture_decision' && isActor && (
          <div className="space-y-2.5">
            <div className="text-center text-xs font-bold text-wood-700">
              Bạn có thể dùng Trang Bị 1 lần trước khi chốt kết quả:
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {cap.canUsePumpkin && (
                <button
                  type="button"
                  disabled={rerollPick.length === 0}
                  onClick={() => onUsePumpkin(rerollPick)}
                  className={`rounded-xl border-2 px-3 py-2 text-xs font-extrabold shadow-sm transition-transform ${
                    rerollPick.length > 0
                      ? 'border-orange-500 bg-orange-500 text-white hover:bg-orange-400 active:scale-95'
                      : 'cursor-not-allowed border-orange-200 bg-orange-50 text-orange-400'
                  }`}
                >
                  🎃 Bí Ngô: Tung lại ({rerollPick.length}/2)
                </button>
              )}
              {cap.canUseNectar && (
                <button
                  type="button"
                  onClick={onUseNectar}
                  className="rounded-xl border-2 border-amber-500 bg-amber-500 px-3 py-2 text-xs font-extrabold text-white shadow-sm transition-transform hover:bg-amber-400 active:scale-95"
                >
                  🍯 Chậu Mật Hoa (+2)
                </button>
              )}
              {cap.canUseCanoe && (
                <button
                  type="button"
                  onClick={onUseCanoe}
                  className="rounded-xl border-2 border-sky-500 bg-sky-600 px-3 py-2 text-xs font-extrabold text-white shadow-sm transition-transform hover:bg-sky-500 active:scale-95"
                >
                  🛶 Xuồng Cứu Hộ (Giữ bài + Rút 1)
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={onConfirm}
              className="w-full rounded-2xl bg-wood-800 px-4 py-2.5 text-sm font-extrabold text-white shadow-btn hover:bg-wood-700"
            >
              Chốt Kết Quả [Space]
            </button>
          </div>
        )}

        {phase === 'capture_decision' && !isActor && (
          <div className="text-center text-xs font-bold text-wood-600">
            Chờ {actor?.name} quyết định có dùng Trang Bị 1 lần hay không...
          </div>
        )}

        {/* Fail Discard Picker */}
        {phase === 'fail_discard' && isActor && (
          <div className="space-y-2">
            <div className="text-center text-xs font-extrabold text-rose-700">
              Tung trượt! Chọn 1 lá để bỏ, giữ lại {cap.playedCards.length - 1} lá về tay:
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {cap.playedCards.map((c) => {
                if (!isNormalCard(c)) return null;
                const m = CARE_COLORS[c.color];
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      audio.playRandomCardPlace();
                      onFailDiscard(c.id);
                    }}
                    className="flex h-20 w-14 flex-col items-center justify-between rounded-xl border-2 p-1 shadow-sm transition-transform hover:-translate-y-1 hover:ring-2 hover:ring-rose-500"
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
                    <span className="text-[9px] font-extrabold text-rose-700">Bỏ</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {phase === 'fail_discard' && !isActor && (
          <div className="text-center text-xs font-bold text-wood-600">
            Chờ {actor?.name} chọn 1 lá bài để bỏ...
          </div>
        )}
      </div>
    </div>
  );
}
