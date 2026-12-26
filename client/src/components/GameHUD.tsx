import { useMemo } from 'react';
import {
  APPROACH_LABELS,
  calcWinProbabilityInt,
  getHandLimit,
  getPermanentBonus,
  getValidApproaches,
  ZOO_CARD_MAP,
  type ApproachType,
  type CardSuit,
} from '@zoowood/shared';
import {
  ArrowUpDown,
  BookOpen,
  Camera,
  Check,
  Copy,
  Dices,
  Layers,
  Maximize2,
  MessageCircle,
  Music,
  Smile,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { useGameStore } from '../store/useGameStore';
import { BgmPopover } from './BgmPopover';
import { ChatDrawer, EmotePopover } from './EmoteChatDrawer';
import { RulesModal } from './RulesModal';
import { TurnCountdown } from './TurnCountdown';

const SUIT_STYLE: Record<CardSuit, { bg: string; label: string }> = {
  red: { bg: 'bg-rose-500 border-rose-700 text-white', label: 'Đỏ' },
  blue: { bg: 'bg-sky-500 border-sky-700 text-white', label: 'Lam' },
  green: { bg: 'bg-emerald-500 border-emerald-700 text-white', label: 'Lá' },
  orange: { bg: 'bg-amber-500 border-amber-700 text-white', label: 'Cam' },
  purple: { bg: 'bg-purple-500 border-purple-700 text-white', label: 'Tím' },
};

const SUIT_ORDER: Record<CardSuit, number> = { red: 0, blue: 1, green: 2, orange: 3, purple: 4 };

const CAM_LABELS = { overview: 'Toàn cảnh', my_pen: 'Chuồng tôi', opp_pen: 'Chuồng bạn', victory: 'Chiến thắng' };

export function GameHUD() {
  const snapshot = useGameStore((s) => s.snapshot);
  const selectedHandIds = useGameStore((s) => s.selectedHandIds);
  const selectedTargetSlot = useGameStore((s) => s.selectedTargetSlot);
  const selectedApproach = useGameStore((s) => s.selectedApproach);
  const handSortMode = useGameStore((s) => s.handSortMode);
  const cameraMode = useGameStore((s) => s.cameraMode);
  const graphicsQuality = useGameStore((s) => s.graphicsQuality);
  const isAnimating = useGameStore((s) => s.isAnimating);
  const thumbs = useGameStore((s) => s.thumbnails);
  const openModal = useGameStore((s) => s.openModal);

  const setOpenModal = useGameStore((s) => s.setOpenModal);
  const toggleHandCard = useGameStore((s) => s.toggleHandCard);
  const selectTargetSlot = useGameStore((s) => s.selectTargetSlot);
  const selectApproach = useGameStore((s) => s.selectApproach);
  const toggleSortMode = useGameStore((s) => s.toggleSortMode);
  const cycleCamera = useGameStore((s) => s.cycleCamera);
  const toggleQuality = useGameStore((s) => s.toggleQuality);
  const drawCard = useGameStore((s) => s.drawCard);
  const attemptCapture = useGameStore((s) => s.attemptCapture);
  const useFreeGear = useGameStore((s) => s.useFreeGear);

  const [copied, setCopied] = useState(false);

  const myP = snapshot?.players.find((p) => p.seat === (snapshot.mySeat ?? 0));
  const oppP = snapshot?.players.find((p) => p.seat !== (snapshot.mySeat ?? 0));

  const isMyTurn = Boolean(
    snapshot && snapshot.phase === 'playing' && snapshot.mySeat === snapshot.turnSeat && !snapshot.pending && !isAnimating,
  );

  const selectedCards = useMemo(
    () => (snapshot ? snapshot.myHand.filter((c) => selectedHandIds.includes(c.id)) : []),
    [snapshot, selectedHandIds],
  );
  const validApproaches = useMemo(() => getValidApproaches(selectedCards), [selectedCards]);
  const activeApproach: ApproachType | null =
    selectedApproach && validApproaches.includes(selectedApproach)
      ? selectedApproach
      : validApproaches[0] ?? null;

  const sortedHand = useMemo(() => {
    if (!snapshot) return [];
    const arr = [...snapshot.myHand];
    arr.sort((a, b) => {
      if (a.kind !== 'number' || b.kind !== 'number') return 0;
      if (handSortMode === 'suit') {
        return SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit] || a.value - b.value;
      }
      return a.value - b.value || SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit];
    });
    return arr;
  }, [snapshot, handSortMode]);

  if (!snapshot) return null;
  const handLimit = getHandLimit(myP?.permanentGear ?? []);
  const diceCount = selectedCards.length;
  const freeMelons = (myP?.oneTimeGear ?? []).filter((id) => ZOO_CARD_MAP[id]?.gearEffect === 'draw_2_free');

  const copyRoom = () => {
    void navigator.clipboard?.writeText(`${window.location.origin}/r/${snapshot.roomId}`);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.();
    else void document.exitFullscreen?.();
  };

  const canCapture = isMyTurn && selectedTargetSlot !== null && activeApproach !== null && diceCount > 0;
  const isHandFull = (snapshot.myHand.length ?? 0) >= handLimit;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2 select-none overflow-hidden">
      {/* TOP BAR */}
      <div className="pointer-events-auto flex items-center justify-between gap-2 rounded-2xl bg-white/90 border border-emerald-200 shadow-lg px-3 py-1.5">
        {/* My Pen summary */}
        <div className="flex items-center gap-2 min-w-0">
          {myP && thumbs[`avatar:${myP.avatarId}`] && (
            <img
              src={thumbs[`avatar:${myP.avatarId}`]}
              alt={myP.name}
              className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-300 object-contain shrink-0"
            />
          )}
          <div className="leading-tight min-w-0">
            <div className="text-xs font-black text-emerald-900 truncate">
              {myP?.name || 'Bạn'} <span className="text-[10px] font-bold text-slate-500">(Chuồng trái)</span>
            </div>
            <div className="text-[11px] font-extrabold text-amber-700">
              {myP?.vp ?? 0} VP · {myP?.animalCount ?? 0} thú
            </div>
          </div>
          {myP && (myP.permanentGear.length > 0 || myP.oneTimeGear.length > 0) && (
            <div className="hidden xl:flex items-center gap-1 ml-1">
              {[...myP.permanentGear, ...myP.oneTimeGear].slice(0, 4).map((gid, i) => {
                const def = ZOO_CARD_MAP[gid];
                return def?.itemImage ? (
                  <img
                    key={`${gid}_${i}`}
                    src={`/assets/items/${def.itemImage}`}
                    alt={def.name}
                    title={`${def.name}: ${def.description}`}
                    className="w-6 h-6 rounded-md bg-amber-50 border border-amber-300 object-contain"
                  />
                ) : null;
              })}
            </div>
          )}
        </div>

        {/* Center turn + deck info */}
        <div className="flex items-center gap-2 shrink-0">
          <div
            className={`rounded-full px-3 py-0.5 text-xs font-black ${
              isMyTurn ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'
            }`}
          >
            {isMyTurn ? 'Lượt của bạn' : `Lượt ${oppP?.name || 'Đối thủ'}`}
          </div>
          <TurnCountdown />
          <div className="hidden md:flex items-center gap-2 text-[11px] font-bold text-slate-600 bg-slate-100 rounded-full px-2.5 py-0.5">
            <span className="inline-flex items-center gap-1">
              <Layers className="w-3 h-3 text-emerald-700" />
              Sở Thú: {snapshot.zooDeckCount}
            </span>
            <span>·</span>
            <span>
              Chăm Sóc: {snapshot.careDeckCount}
              {snapshot.careReshuffleCount > 0 ? ' (L2)' : ''}
            </span>
          </div>
        </div>

        {/* Opponent summary + controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden lg:flex items-center gap-1.5 mr-1">
            <div className="text-right leading-tight">
              <div className="text-xs font-black text-slate-800 truncate max-w-[100px]">{oppP?.name || 'Đối thủ'}</div>
              <div className="text-[11px] font-extrabold text-amber-700">
                {oppP?.vp ?? 0} VP · {oppP?.animalCount ?? 0} thú · {oppP?.handCount ?? 0} lá
              </div>
            </div>
            {oppP && thumbs[`avatar:${oppP.avatarId}`] && (
              <img
                src={thumbs[`avatar:${oppP.avatarId}`]}
                alt={oppP.name}
                className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-300 object-contain shrink-0"
              />
            )}
          </div>

          <button
            onClick={copyRoom}
            title={`Copy link phòng ${snapshot.roomId}`}
            className="inline-flex items-center gap-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 px-2 py-1 text-[10px] font-black text-amber-900"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
            <span>{snapshot.roomId}</span>
          </button>
          <button
            onClick={cycleCamera}
            title="Đổi góc Camera [C]"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 hover:bg-slate-200 px-2 py-1 text-[10px] font-bold text-slate-700"
          >
            <Camera className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">{CAM_LABELS[cameraMode]}</span>
          </button>
          <button
            onClick={toggleQuality}
            title="Chuyển chế độ đồ họa"
            className={`rounded-lg px-2 py-1 text-[10px] font-black ${
              graphicsQuality === 'light' ? 'bg-sky-100 text-sky-800' : 'bg-emerald-100 text-emerald-800'
            }`}
          >
            {graphicsQuality === 'light' ? 'Nhẹ' : 'Đẹp'}
          </button>
          <button
            onClick={() => setOpenModal(openModal === 'bgm' ? 'none' : 'bgm')}
            title="Nhạc Tết & Âm lượng [M]/[N]"
            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600"
          >
            <Music className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setOpenModal(openModal === 'rules' ? 'none' : 'rules')}
            title="Luật chơi"
            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
          >
            <BookOpen className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={toggleFullscreen}
            title="Toàn màn hình [F]"
            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 5 ZOO CARDS ROW (Compact top-center, leaves 3D park & both pens wide open) */}
      <div className="pointer-events-auto mx-auto mt-1.5 flex items-stretch justify-center gap-2 max-w-[1020px] w-full">
        {snapshot.board.map((cardId, slotIdx) => {
          if (!cardId) {
            return (
              <div
                key={slotIdx}
                className="w-[180px] h-[112px] rounded-2xl border-2 border-dashed border-white/60 bg-white/25 flex items-center justify-center text-xs font-bold text-white"
              >
                Trống
              </div>
            );
          }
          const def = ZOO_CARD_MAP[cardId];
          const isSelected = selectedTargetSlot === slotIdx;
          const isLegendary = def.kind === 'legendary';
          const isGear = def.kind === 'gear';

          let winPct: number | null = null;
          if (activeApproach && def.thresholds && diceCount > 0) {
            const bonus = getPermanentBonus(myP?.permanentGear ?? [], activeApproach);
            winPct = calcWinProbabilityInt(diceCount, bonus, def.thresholds[activeApproach]);
          }

          return (
            <button
              key={`${cardId}_${slotIdx}`}
              onClick={() => selectTargetSlot(slotIdx)}
              className={`relative flex flex-col justify-between w-[184px] rounded-2xl border-2 p-2 text-left transition-all shadow-lg ${
                isSelected
                  ? 'border-yellow-400 bg-amber-50 -translate-y-1 ring-2 ring-yellow-300'
                  : isLegendary
                    ? 'border-amber-400 bg-gradient-to-b from-amber-50 to-white hover:-translate-y-0.5'
                    : isGear
                      ? 'border-sky-300 bg-gradient-to-b from-sky-50 to-white hover:-translate-y-0.5'
                      : 'border-emerald-200 bg-white/95 hover:-translate-y-0.5'
              }`}
            >
              <div className="flex items-start gap-2">
                <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0 overflow-hidden">
                  {def.modelFile && thumbs[`pet:${def.id}`] ? (
                    <img src={thumbs[`pet:${def.id}`]} alt={def.name} className="w-11 h-11 object-contain" />
                  ) : def.itemImage ? (
                    <img src={`/assets/items/${def.itemImage}`} alt={def.name} className="w-9 h-9 object-contain" />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-black text-slate-900 leading-tight truncate">{def.name}</div>
                  <div className="mt-0.5 inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-black bg-amber-100 text-amber-900">
                    {isGear ? (
                      <span>{def.gearMode === 'permanent' ? 'Trang bị VV' : 'Dùng 1 lần'}</span>
                    ) : (
                      <span>{isLegendary ? '★ ' : ''}{def.vp} VP</span>
                    )}
                  </div>
                </div>
              </div>

              {def.thresholds && (
                <div className="grid grid-cols-3 gap-1 mt-1.5 text-[10px] font-extrabold text-center">
                  {(['feed', 'play', 'train'] as const).map((ap) => {
                    const hl = activeApproach === ap;
                    return (
                      <div
                        key={ap}
                        className={`rounded-lg py-0.5 border ${
                          hl
                            ? 'bg-emerald-600 text-white border-emerald-700'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        <div className="text-[8px] font-bold opacity-85">{ap === 'feed' ? 'Ăn' : ap === 'play' ? 'Chơi' : 'Luyện'}</div>
                        <div>{def.thresholds![ap]}</div>
                      </div>
                    );
                  })}
                </div>
              )}

              {winPct !== null && (
                <div
                  className={`absolute -top-2 -right-2 rounded-full px-2 py-0.5 text-[10px] font-black shadow border ${
                    winPct >= 75
                      ? 'bg-emerald-500 text-white border-emerald-700'
                      : winPct >= 40
                        ? 'bg-amber-400 text-slate-900 border-amber-600'
                        : 'bg-rose-500 text-white border-rose-700'
                  }`}
                >
                  {winPct}%
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* SPACER — keeps center 3D Zoo Park, Both Pens & 3D Dice completely visible */}
      <div className="flex-1" />

      {/* BOTTOM HAND & ACTION DOCK */}
      <div className="pointer-events-auto flex flex-col gap-1.5 max-w-[1260px] w-full mx-auto">
        {/* Approach chips & primary actions */}
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-1.5">
            {diceCount > 0 && validApproaches.length > 0 && (
              <div className="flex items-center gap-1 rounded-full bg-white/95 border border-emerald-200 px-2.5 py-1 shadow">
                <Dices className="w-3.5 h-3.5 text-emerald-700" />
                <span className="text-[11px] font-black text-slate-800 mr-1">{diceCount} xúc xắc:</span>
                {validApproaches.map((ap) => (
                  <button
                    key={ap}
                    onClick={() => selectApproach(ap)}
                    className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                      activeApproach === ap
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-emerald-100'
                    }`}
                  >
                    {APPROACH_LABELS[ap]}
                  </button>
                ))}
              </div>
            )}

            {isMyTurn && freeMelons.map((gid, i) => (
              <button
                key={`${gid}_${i}`}
                onClick={() => useFreeGear(gid)}
                className="inline-flex items-center gap-1 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white px-2.5 py-1 text-[11px] font-black shadow"
              >
                <Zap className="w-3 h-3" />
                <span>Dưa Hấu (+2 lá)</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {isMyTurn && (
              <>
                <button
                  onClick={() => drawCard(isHandFull ? selectedHandIds[0] : undefined)}
                  disabled={isHandFull && selectedHandIds.length !== 1}
                  className="rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-45 text-white px-3.5 py-1.5 text-xs font-black shadow"
                >
                  {isHandFull ? 'Bỏ 1 & Rút bài' : 'Rút bài [Space]'}
                </button>
                <button
                  onClick={attemptCapture}
                  disabled={!canCapture}
                  className="inline-flex items-center gap-1 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-white px-4 py-1.5 text-xs font-black shadow"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Tương Tác ({diceCount})</span>
                </button>
              </>
            )}
            <button
              onClick={toggleSortMode}
              title="Sắp xếp bài [S]"
              className="inline-flex items-center gap-1 rounded-xl bg-white/95 hover:bg-slate-100 border border-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 shadow"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              <span>{handSortMode === 'suit' ? 'Màu' : 'Số'}</span>
            </button>
            <button
              onClick={() => setOpenModal(openModal === 'emotes' ? 'none' : 'emotes')}
              title="Biểu cảm 3D"
              className="p-1.5 rounded-xl bg-white/95 hover:bg-amber-50 border border-amber-200 text-amber-600 shadow"
            >
              <Smile className="w-4 h-4" />
            </button>
            <button
              onClick={() => setOpenModal(openModal === 'chat' ? 'none' : 'chat')}
              title="Chat & Nhật ký"
              className="p-1.5 rounded-xl bg-white/95 hover:bg-emerald-50 border border-emerald-200 text-emerald-700 shadow"
            >
              <MessageCircle className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Care Cards Hand */}
        <div className="flex items-center justify-center gap-1.5 rounded-2xl bg-white/85 border border-emerald-200 shadow-xl px-3 py-2">
          <div className="text-[10px] font-black text-emerald-900 mr-1.5 leading-tight text-center shrink-0">
            <div>TAY BÀI</div>
            <div className="text-xs">{snapshot.myHand.length}/{handLimit}</div>
          </div>
          <div className="flex items-center justify-center gap-1.5 flex-wrap">
            {sortedHand.map((card) => {
              if (card.kind !== 'number') return null;
              const sel = selectedHandIds.includes(card.id);
              const style = SUIT_STYLE[card.suit];
              return (
                <button
                  key={card.id}
                  onClick={() => toggleHandCard(card.id)}
                  className={`relative w-[54px] h-[74px] rounded-xl border-2 flex flex-col items-center justify-between py-1.5 font-black shadow-md transition-transform ${
                    style.bg
                  } ${sel ? '-translate-y-2.5 ring-2 ring-yellow-300 scale-105' : 'hover:-translate-y-1'}`}
                >
                  <span className="text-[9px] font-bold opacity-90">{style.label}</span>
                  <span className="text-2xl leading-none">{card.value}</span>
                  <span className="text-[8px] font-bold opacity-80">{sel ? 'CHỌN' : '·'}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Popovers & Modals */}
      {openModal === 'bgm' && <BgmPopover onClose={() => setOpenModal('none')} />}
      {openModal === 'rules' && <RulesModal onClose={() => setOpenModal('none')} />}
      {openModal === 'emotes' && <EmotePopover onClose={() => setOpenModal('none')} />}
      {openModal === 'chat' && <ChatDrawer onClose={() => setOpenModal('none')} />}
    </div>
  );
}
