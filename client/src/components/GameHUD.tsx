import { useMemo, useState } from 'react';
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
  Crown,
  Dices,
  Layers,
  Maximize2,
  MessageCircle,
  Music,
  Smile,
  Sparkles,
  Star,
  Zap,
} from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { BgmPopover } from './BgmPopover';
import { ChatDrawer, EmotePopover } from './EmoteChatDrawer';
import { GearTooltip } from './GearTooltip';
import { RulesModal } from './RulesModal';
import { TurnCountdown } from './TurnCountdown';

const SUIT_STYLE: Record<
  CardSuit,
  { outer: string; inner: string; badge: string; text: string; label: string; glyph: string }
> = {
  red: {
    outer: 'bg-rose-400 border-rose-600',
    inner: 'bg-rose-50 text-rose-700',
    badge: 'bg-rose-500 text-white',
    text: 'text-rose-600',
    label: 'Đỏ',
    glyph: '🍓',
  },
  blue: {
    outer: 'bg-sky-400 border-sky-600',
    inner: 'bg-sky-50 text-sky-700',
    badge: 'bg-sky-500 text-white',
    text: 'text-sky-600',
    label: 'Lam',
    glyph: '💧',
  },
  green: {
    outer: 'bg-emerald-400 border-emerald-600',
    inner: 'bg-emerald-50 text-emerald-700',
    badge: 'bg-emerald-500 text-white',
    text: 'text-emerald-600',
    label: 'Lá',
    glyph: '🍀',
  },
  orange: {
    outer: 'bg-amber-400 border-amber-600',
    inner: 'bg-amber-50 text-amber-800',
    badge: 'bg-amber-500 text-white',
    text: 'text-amber-600',
    label: 'Cam',
    glyph: '☀️',
  },
  purple: {
    outer: 'bg-violet-400 border-violet-600',
    inner: 'bg-violet-50 text-violet-700',
    badge: 'bg-violet-500 text-white',
    text: 'text-violet-600',
    label: 'Tím',
    glyph: '✦',
  },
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
  const setHoveredGear = useGameStore((s) => s.setHoveredGear);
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
      <div className="pointer-events-auto flex items-center justify-between gap-2 rounded-2xl bg-[#FFFDF5]/95 border-2 border-emerald-200 border-b-[3px] shadow-lg px-3 py-1.5">
        {/* My Pen summary */}
        <div className="flex items-center gap-2 min-w-0">
          {myP && thumbs[`avatar:${myP.avatarId}`] && (
            <img
              src={thumbs[`avatar:${myP.avatarId}`]}
              alt={myP.name}
              className="w-8 h-8 rounded-xl bg-emerald-50 border-2 border-emerald-300 object-contain shrink-0"
            />
          )}
          <div className="leading-tight min-w-0">
            <div className="font-cute text-sm font-extrabold text-emerald-900 truncate leading-none">
              {myP?.name || 'Bạn'}
            </div>
            <div className="text-[11px] font-extrabold text-amber-700 mt-0.5">
              {myP?.vp ?? 0} VP · {myP?.animalCount ?? 0} thú
            </div>
          </div>
          {myP && (myP.permanentGear.length > 0 || myP.oneTimeGear.length > 0) && (
            <div className="hidden xl:flex items-center gap-1 ml-1">
              {[...myP.permanentGear, ...myP.oneTimeGear].slice(0, 6).map((gid, i) => {
                const def = ZOO_CARD_MAP[gid];
                return def?.itemImage ? (
                  <button
                    key={`${gid}_${i}`}
                    type="button"
                    onMouseEnter={(e) => setHoveredGear({ cardId: gid, owner: 'my', x: e.clientX, y: e.clientY })}
                    onMouseMove={(e) => setHoveredGear({ cardId: gid, owner: 'my', x: e.clientX, y: e.clientY })}
                    onMouseLeave={() => setHoveredGear(null)}
                    onClick={() => {
                      if (def.gearEffect === 'draw_2_free' && isMyTurn) useFreeGear(gid);
                    }}
                    className={`w-7 h-7 rounded-lg border-2 flex items-center justify-center transition-transform hover:scale-110 ${
                      def.gearMode === 'permanent'
                        ? 'bg-emerald-50 border-emerald-400'
                        : 'bg-amber-50 border-amber-400'
                    }`}
                  >
                    <img src={`/assets/items/${def.itemImage}`} alt={def.name} className="w-5 h-5 object-contain" />
                  </button>
                ) : null;
              })}
            </div>
          )}
        </div>

        {/* Center turn + deck info */}
        <div className="flex items-center gap-2 shrink-0">
          <div
            className={`font-cute rounded-full px-3.5 py-0.5 text-xs font-extrabold shadow-sm ${
              isMyTurn ? 'bg-emerald-500 text-white border border-emerald-700' : 'bg-slate-200 text-slate-700'
            }`}
          >
            {isMyTurn ? '✨ Lượt của bạn' : `Lượt ${oppP?.name || 'Đối thủ'}`}
          </div>
          <TurnCountdown />
          <div className="hidden md:flex items-center gap-2 text-[11px] font-bold text-slate-600 bg-amber-50 border border-amber-200 rounded-full px-2.5 py-0.5">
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
              <div className="font-cute text-sm font-extrabold text-slate-800 truncate max-w-[100px] leading-none">
                {oppP?.name || 'Đối thủ'}
              </div>
              <div className="text-[11px] font-extrabold text-amber-700 mt-0.5">
                {oppP?.vp ?? 0} VP · {oppP?.animalCount ?? 0} thú · {oppP?.handCount ?? 0} lá
              </div>
            </div>
            {oppP && thumbs[`avatar:${oppP.avatarId}`] && (
              <img
                src={thumbs[`avatar:${oppP.avatarId}`]}
                alt={oppP.name}
                className="w-8 h-8 rounded-xl bg-amber-50 border-2 border-amber-300 object-contain shrink-0"
              />
            )}
          </div>

          <button
            onClick={copyRoom}
            title={`Copy link phòng ${snapshot.roomId}`}
            className="inline-flex items-center gap-1 rounded-xl bg-amber-50 hover:bg-amber-100 border-2 border-amber-200 px-2 py-1 text-[10px] font-black text-amber-900"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
            <span>{snapshot.roomId}</span>
          </button>
          <button
            onClick={cycleCamera}
            title="Đổi góc Camera [C]"
            className="inline-flex items-center gap-1 rounded-xl bg-slate-100 hover:bg-slate-200 px-2 py-1 text-[10px] font-bold text-slate-700"
          >
            <Camera className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">{CAM_LABELS[cameraMode]}</span>
          </button>
          <button
            onClick={toggleQuality}
            title="Chuyển chế độ đồ họa"
            className={`rounded-xl px-2 py-1 text-[10px] font-black ${
              graphicsQuality === 'light' ? 'bg-sky-100 text-sky-800' : 'bg-emerald-100 text-emerald-800'
            }`}
          >
            {graphicsQuality === 'light' ? 'Nhẹ' : 'Đẹp'}
          </button>
          <button
            onClick={() => setOpenModal(openModal === 'bgm' ? 'none' : 'bgm')}
            title="Nhạc Tết & Âm lượng [M]/[N]"
            className="p-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600"
          >
            <Music className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setOpenModal(openModal === 'rules' ? 'none' : 'rules')}
            title="Luật chơi"
            className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
          >
            <BookOpen className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={toggleFullscreen}
            title="Toàn màn hình [F]"
            className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 5 CUTE ZOO CARDS ROW */}
      <div className="pointer-events-auto mx-auto mt-1.5 flex items-stretch justify-center gap-2.5 max-w-[1060px] w-full">
        {snapshot.board.map((cardId, slotIdx) => {
          if (!cardId) {
            return (
              <div
                key={slotIdx}
                className="w-[192px] h-[126px] rounded-[20px] border-2 border-dashed border-white/75 bg-white/25 flex items-center justify-center font-cute text-sm font-extrabold text-white"
              >
                Ô trống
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
              onMouseEnter={(e) => {
                if (isGear) setHoveredGear({ cardId, owner: 'board', x: e.clientX, y: e.clientY });
              }}
              onMouseMove={(e) => {
                if (isGear) setHoveredGear({ cardId, owner: 'board', x: e.clientX, y: e.clientY });
              }}
              onMouseLeave={() => {
                if (isGear) setHoveredGear(null);
              }}
              className={`relative flex flex-col justify-between w-[196px] rounded-[20px] border-2 border-b-[4px] p-2 text-left transition-all shadow-lg ${
                isSelected
                  ? 'border-yellow-400 bg-[#FFF9DB] -translate-y-1.5 ring-4 ring-yellow-300/60'
                  : isLegendary
                    ? 'cute-legendary hover:-translate-y-1'
                    : isGear
                      ? 'cute-gear-bg border-sky-300 hover:-translate-y-1'
                      : 'bg-[#FFFDF5] border-emerald-200 hover:border-emerald-400 hover:-translate-y-1'
              }`}
            >
              {/* Cute top ribbon */}
              <div className="flex items-center justify-between gap-1 mb-1">
                <span
                  className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[9px] font-black tracking-wide ${
                    isLegendary
                      ? 'bg-amber-400 text-amber-950'
                      : isGear
                        ? def.gearMode === 'permanent'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                        : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {isLegendary && <Crown className="w-2.5 h-2.5" />}
                  {isLegendary
                    ? 'Huyền Thoại'
                    : isGear
                      ? def.gearMode === 'permanent'
                        ? 'Nội tại'
                        : '1 Lần'
                      : 'Động Vật'}
                </span>

                {!isGear && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-300 border border-amber-500 px-1.5 py-0.5 text-[10px] font-black text-amber-950 shadow-sm">
                    <Star className="w-2.5 h-2.5 fill-amber-600 text-amber-700" />
                    {def.vp}
                  </span>
                )}
              </div>

              {/* Polka portrait + name */}
              <div className="flex items-center gap-2">
                <div
                  className={`w-12 h-12 rounded-2xl border-2 flex items-center justify-center shrink-0 overflow-hidden cute-polka ${
                    isLegendary
                      ? 'bg-amber-100 border-amber-300'
                      : isGear
                        ? 'bg-sky-100 border-sky-200'
                        : 'bg-emerald-100 border-emerald-200'
                  }`}
                >
                  {def.modelFile && thumbs[`pet:${def.id}`] ? (
                    <img src={thumbs[`pet:${def.id}`]} alt={def.name} className="w-11 h-11 object-contain" />
                  ) : def.itemImage ? (
                    <img src={`/assets/items/${def.itemImage}`} alt={def.name} className="w-9 h-9 object-contain" />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-cute text-[13px] font-extrabold text-slate-900 leading-tight truncate">
                    {def.name}
                  </div>
                  {isGear && (
                    <div className="text-[9px] font-bold text-sky-700 leading-tight mt-0.5 line-clamp-2">
                      Di chuột xem chi tiết
                    </div>
                  )}
                </div>
              </div>

              {/* Candy-pill approach thresholds */}
              {def.thresholds && (
                <div className="grid grid-cols-3 gap-1 mt-1.5 text-[10px] font-extrabold text-center">
                  {(['feed', 'play', 'train'] as const).map((ap) => {
                    const hl = activeApproach === ap;
                    const pillIdle =
                      ap === 'feed'
                        ? 'bg-amber-50 text-amber-900 border-amber-200'
                        : ap === 'play'
                          ? 'bg-sky-50 text-sky-900 border-sky-200'
                          : 'bg-violet-50 text-violet-900 border-violet-200';
                    const pillActive =
                      ap === 'feed'
                        ? 'bg-amber-500 text-white border-amber-700 shadow-sm'
                        : ap === 'play'
                          ? 'bg-sky-500 text-white border-sky-700 shadow-sm'
                          : 'bg-violet-500 text-white border-violet-700 shadow-sm';
                    return (
                      <div
                        key={ap}
                        className={`rounded-xl py-0.5 border transition-colors ${hl ? pillActive : pillIdle}`}
                      >
                        <div className="text-[8px] font-bold leading-none opacity-90">
                          {ap === 'feed' ? '🥕 Ăn' : ap === 'play' ? '🎈 Chơi' : '✨ Luyện'}
                        </div>
                        <div className="font-cute text-xs font-extrabold leading-tight">
                          {def.thresholds![ap]}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Glossy win% badge */}
              {winPct !== null && (
                <div
                  key={`${slotIdx}_${winPct}`}
                  className={`animate-badge-pop absolute -top-2.5 -right-2 rounded-full px-2 py-0.5 font-cute text-[11px] font-extrabold shadow-md border-2 ${
                    winPct >= 75
                      ? 'bg-emerald-500 text-white border-white'
                      : winPct >= 40
                        ? 'bg-amber-400 text-slate-900 border-white'
                        : 'bg-rose-500 text-white border-white'
                  }`}
                >
                  {winPct}%
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* SPACER — wide clear view of both square 3D pens, mounted gears & dice */}
      <div className="flex-1" />

      {/* BOTTOM HAND & ACTION DOCK */}
      <div className="pointer-events-auto flex flex-col gap-1.5 max-w-[1260px] w-full mx-auto">
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-1.5">
            {diceCount > 0 && validApproaches.length > 0 && (
              <div className="flex items-center gap-1 rounded-full bg-[#FFFDF5]/95 border-2 border-emerald-200 px-3 py-1 shadow-md">
                <Dices className="w-3.5 h-3.5 text-emerald-700" />
                <span className="font-cute text-xs font-extrabold text-slate-800 mr-1">
                  {diceCount} xúc xắc:
                </span>
                {validApproaches.map((ap) => (
                  <button
                    key={ap}
                    onClick={() => selectApproach(ap)}
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-black transition-transform hover:scale-105 ${
                      activeApproach === ap
                        ? 'bg-emerald-500 text-white shadow'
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
                onMouseEnter={(e) => setHoveredGear({ cardId: gid, owner: 'my', x: e.clientX, y: e.clientY })}
                onMouseLeave={() => setHoveredGear(null)}
                className="inline-flex items-center gap-1 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white border-b-2 border-emerald-700 px-3 py-1 text-[11px] font-black shadow"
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
                  className="font-cute rounded-2xl bg-sky-500 hover:bg-sky-600 disabled:opacity-45 border-b-[3px] border-sky-700 text-white px-4 py-1 text-xs font-extrabold shadow"
                >
                  {isHandFull ? 'Bỏ 1 & Rút bài' : 'Rút bài [Space]'}
                </button>
                <button
                  onClick={attemptCapture}
                  disabled={!canCapture}
                  className="font-cute inline-flex items-center gap-1 rounded-2xl bg-amber-400 hover:bg-amber-500 disabled:opacity-40 border-b-[3px] border-amber-600 text-amber-950 px-4 py-1 text-xs font-extrabold shadow"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Tương Tác ({diceCount})</span>
                </button>
              </>
            )}
            <button
              onClick={toggleSortMode}
              title="Sắp xếp bài [S]"
              className="inline-flex items-center gap-1 rounded-xl bg-[#FFFDF5] hover:bg-slate-100 border-2 border-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 shadow"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              <span>{handSortMode === 'suit' ? 'Màu' : 'Số'}</span>
            </button>
            <button
              onClick={() => setOpenModal(openModal === 'emotes' ? 'none' : 'emotes')}
              title="Biểu cảm 3D"
              className="p-1.5 rounded-xl bg-[#FFFDF5] hover:bg-amber-50 border-2 border-amber-200 text-amber-600 shadow"
            >
              <Smile className="w-4 h-4" />
            </button>
            <button
              onClick={() => setOpenModal(openModal === 'chat' ? 'none' : 'chat')}
              title="Chat & Nhật ký"
              className="p-1.5 rounded-xl bg-[#FFFDF5] hover:bg-emerald-50 border-2 border-emerald-200 text-emerald-700 shadow"
            >
              <MessageCircle className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Cute Pastel Tabletop Care Hand */}
        <div className="flex items-center justify-center gap-2 rounded-[22px] bg-[#FFFDF5]/90 border-2 border-emerald-200 border-b-[3px] shadow-xl px-3 py-2">
          <div className="text-[10px] font-black text-emerald-900 mr-1 leading-tight text-center shrink-0">
            <div className="font-cute text-xs">TAY BÀI</div>
            <div className="text-[11px] text-amber-700">{snapshot.myHand.length}/{handLimit}</div>
          </div>
          <div className="flex items-center justify-center gap-1.5 flex-wrap">
            {sortedHand.map((card, idx) => {
              if (card.kind !== 'number') return null;
              const sel = selectedHandIds.includes(card.id);
              const style = SUIT_STYLE[card.suit];
              const total = sortedHand.length;
              const tilt = total > 1 ? ((idx - (total - 1) * 0.5) / total) * 5.5 : 0;
              return (
                <button
                  key={card.id}
                  onClick={() => toggleHandCard(card.id)}
                  style={{
                    transform: sel
                      ? 'translateY(-11px) scale(1.07) rotate(0deg)'
                      : `rotate(${tilt}deg)`,
                  }}
                  className={`relative w-[58px] h-[80px] rounded-2xl border-2 border-b-[4px] p-1 shadow-md transition-transform duration-150 hover:-translate-y-2 hover:scale-105 ${
                    style.outer
                  } ${sel ? 'ring-4 ring-yellow-300 z-10' : ''}`}
                >
                  <div
                    className={`w-full h-full rounded-[11px] flex flex-col items-center justify-between py-1 cute-polka ${style.inner}`}
                  >
                    <div className="w-full px-1 flex items-center justify-between text-[9px] font-black leading-none">
                      <span>{card.value}</span>
                      <span>{style.glyph}</span>
                    </div>
                    <div className={`font-cute text-[28px] font-extrabold leading-none ${style.text}`}>
                      {card.value}
                    </div>
                    <span className={`rounded-full px-1.5 py-0.2 text-[7px] font-black ${style.badge}`}>
                      {sel ? 'CHỌN' : style.label}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Hover Tooltip & Modals */}
      <GearTooltip />
      {openModal === 'bgm' && <BgmPopover onClose={() => setOpenModal('none')} />}
      {openModal === 'rules' && <RulesModal onClose={() => setOpenModal('none')} />}
      {openModal === 'emotes' && <EmotePopover onClose={() => setOpenModal('none')} />}
      {openModal === 'chat' && <ChatDrawer onClose={() => setOpenModal('none')} />}
    </div>
  );
}
