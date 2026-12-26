import { useMemo } from 'react';
import {
  APPROACH_META,
  CARE_COLORS,
  CARE_COLOR_ORDER,
  EMOTE_LIST,
  getBestApproach,
  getPlayerColorMeta,
  getValidApproaches,
  isNormalCard,
  type Approach,
  type CareCard,
  type ZooCardDef,
} from '@zoowood/shared';
import { ArrowUpDown, Layers, Shield, Sparkles, Trophy, Zap } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { audio } from '../lib/audio';
import { PetAvatar, ZooCardArt } from './AssetArt';

function getOddsBadgeClass(percent: number) {
  if (percent >= 80) return 'bg-emerald-600 text-white';
  if (percent >= 50) return 'bg-amber-500 text-white';
  if (percent >= 25) return 'bg-orange-500 text-white';
  return 'bg-rose-600 text-white';
}

function CareCardButton({
  card,
  selected,
  disabled,
  onClick,
  compact = false,
}: {
  card: CareCard;
  selected: boolean;
  disabled?: boolean;
  onClick: () => void;
  compact?: boolean;
}) {
  if (card.kind !== 'normal') return null;
  const meta = CARE_COLORS[card.color];
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`relative flex shrink-0 flex-col items-center justify-between rounded-2xl border-2 transition-transform duration-150 ${
        compact ? 'h-[86px] w-[58px] p-1' : 'h-[104px] w-[70px] sm:h-[112px] sm:w-[76px] p-1.5'
      } ${
        selected
          ? '-translate-y-3 scale-105 shadow-card-lift ring-2 ring-wood-900'
          : 'shadow-card hover:-translate-y-1.5'
      } ${disabled ? 'opacity-65 cursor-default' : 'cursor-pointer'}`}
      style={{
        backgroundColor: meta.bgHex,
        borderColor: selected ? '#2E1B0C' : meta.borderHex,
      }}
    >
      <div
        className="flex w-full items-center justify-between text-[11px] font-black leading-none"
        style={{ color: meta.darkHex }}
      >
        <span>{card.value}</span>
        <span>{meta.symbol}</span>
      </div>
      <div
        className={`flex items-center justify-center rounded-full font-display font-black text-white shadow-inner ${
          compact ? 'h-9 w-9 text-xl' : 'h-11 w-11 text-2xl sm:h-12 sm:w-12'
        }`}
        style={{ backgroundColor: meta.hex }}
      >
        {card.value}
      </div>
      <div
        className="text-[10px] font-extrabold uppercase tracking-tight"
        style={{ color: meta.darkHex }}
      >
        {meta.shortLabel}
      </div>
    </button>
  );
}

function ZooLandscapeCard({
  card,
  slotIndex,
  selected,
  selectable,
  oddsPreview,
  onClick,
}: {
  card: ZooCardDef | null;
  slotIndex: number;
  selected: boolean;
  selectable: boolean;
  oddsPreview: ReturnType<typeof getBestApproach> | null;
  onClick: () => void;
}) {
  if (!card) {
    return (
      <div className="flex h-[222px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-emerald-700/35 bg-white/30 text-xs font-bold text-emerald-900/50">
        Đang lật lá mới...
      </div>
    );
  }

  const isLegendary = card.kind === 'legendary';
  const isGear = card.kind === 'gear_permanent' || card.kind === 'gear_oneshot';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative flex h-[222px] flex-col justify-between overflow-hidden rounded-2xl border-2 p-2 text-left transition-transform duration-150 ${
        isLegendary
          ? 'border-amber-500 bg-gradient-to-b from-amber-50 via-yellow-50 to-orange-50'
          : isGear
          ? 'border-sky-400 bg-gradient-to-b from-sky-50 to-white'
          : 'border-wood-300 bg-gradient-to-b from-white to-wood-50'
      } ${
        selected
          ? '-translate-y-2 scale-[1.03] shadow-card-lift ring-3 ring-emerald-600'
          : selectable
          ? 'shadow-card hover:-translate-y-1'
          : 'shadow-card opacity-95'
      }`}
    >
      {/* Top Row: VP / Type Badge + Odds % */}
      <div className="flex w-full items-start justify-between gap-1">
        {isGear ? (
          <span className="inline-flex items-center gap-0.5 rounded-full bg-sky-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
            {card.kind === 'gear_oneshot' ? <Zap className="h-2.5 w-2.5" /> : <Shield className="h-2.5 w-2.5" />}
            {card.kind === 'gear_oneshot' ? '1 lần' : 'Vĩnh viễn'}
          </span>
        ) : (
          <span
            className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-black text-white shadow-sm ${
              isLegendary ? 'bg-amber-600' : 'bg-emerald-700'
            }`}
          >
            {isLegendary && <Sparkles className="h-3 w-3" />}
            {card.vp} VP
          </span>
        )}

        {oddsPreview && (
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-black tabular-nums shadow-sm ${getOddsBadgeClass(
              oddsPreview.odds.percent
            )}`}
            title={`Tốt nhất: ${APPROACH_META[oddsPreview.approach].label} (cần ${oddsPreview.threshold}${oddsPreview.bonus > 0 ? `, cộng +${oddsPreview.bonus}` : ''})`}
          >
            {oddsPreview.odds.percent}%
          </span>
        )}
      </div>

      {/* Art */}
      <div className="relative flex flex-1 items-center justify-center">
        <ZooCardArt
          card={card}
          className={isLegendary ? 'h-[92px] w-[92px]' : 'h-[82px] w-[82px]'}
        />
        {isLegendary && (
          <span className="absolute -bottom-0.5 rounded-full bg-amber-200 px-2 py-0 text-[9px] font-black uppercase tracking-wider text-amber-900">
            Huyền Thoại
          </span>
        )}
      </div>

      {/* Name + Gear Desc */}
      <div className="w-full">
        <div className="truncate text-center font-display text-[13px] font-extrabold leading-tight text-wood-900">
          {card.name}
        </div>
        {isGear && card.description && (
          <div className="mt-0.5 line-clamp-2 text-center text-[9.5px] font-semibold leading-tight text-sky-900/80">
            {card.description.replace(/^Vĩnh viễn:\s*|^Dùng 1 lần:\s*/i, '')}
          </div>
        )}
      </div>

      {/* Threshold Pills */}
      {card.thresholds && (
        <div className="mt-1 grid w-full grid-cols-3 gap-1 text-center text-[10px] font-extrabold">
          {(['feed', 'play', 'train'] as Approach[]).map((ap) => {
            const activeAp = oddsPreview?.approach === ap;
            const meta = APPROACH_META[ap];
            return (
              <div
                key={ap}
                className={`rounded-lg border px-0.5 py-0.5 leading-tight ${
                  activeAp ? 'scale-105 ring-1 ring-wood-900' : 'opacity-90'
                }`}
                style={{
                  backgroundColor: meta.bg,
                  borderColor: activeAp ? '#2E1B0C' : meta.border,
                  color: meta.color,
                }}
              >
                <div className="text-[8.5px] font-bold">
                  {ap === 'feed' ? 'Ăn' : ap === 'play' ? 'Chơi' : 'Huấn'}
                </div>
                <div className="text-[11px] font-black leading-none">
                  {card.thresholds![ap]}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Keyboard hint on selected */}
      {selected && (
        <span className="sr-only">Mục tiêu slot {slotIndex + 1} đang chọn</span>
      )}
    </button>
  );
}

export function GameBoard({
  onReload,
  onCapture,
  onUseWatermelon,
  onSendEmote,
}: {
  onReload: (discardCardId?: string) => void;
  onCapture: (cardIds: string[], slot: number, approach?: Approach) => void;
  onUseWatermelon: () => void;
  onSendEmote: (key: string) => void;
}) {
  const gameState = useGameStore((s) => s.gameState);
  const playerId = useGameStore((s) => s.playerId);
  const selectedCardIds = useGameStore((s) => s.selectedCardIds);
  const selectedTargetSlot = useGameStore((s) => s.selectedTargetSlot);
  const approachOverride = useGameStore((s) => s.approachOverride);
  const sortMode = useGameStore((s) => s.sortMode);
  const actionLocked = useGameStore((s) => s.actionLocked);
  const floatingEmotes = useGameStore((s) => s.floatingEmotes);

  const toggleSelectCard = useGameStore((s) => s.toggleSelectCard);
  const clearSelection = useGameStore((s) => s.clearSelection);
  const setTargetSlot = useGameStore((s) => s.setTargetSlot);
  const setApproachOverride = useGameStore((s) => s.setApproachOverride);
  const toggleSortMode = useGameStore((s) => s.toggleSortMode);

  const me = gameState?.players.find((p) => p.id === playerId) ?? null;
  const opp = gameState?.players.find((p) => p.id !== playerId) ?? null;
  const isMyTurn =
    gameState?.phase === 'playing' && gameState.currentTurnPlayerId === playerId;

  const sortedHand = useMemo(() => {
    const hand = [...(me?.hand ?? [])];
    return hand.sort((a, b) => {
      if (!isNormalCard(a) || !isNormalCard(b)) return 0;
      if (sortMode === 'color') {
        const ci = CARE_COLOR_ORDER.indexOf(a.color) - CARE_COLOR_ORDER.indexOf(b.color);
        return ci !== 0 ? ci : a.value - b.value;
      }
      return a.value !== b.value
        ? a.value - b.value
        : CARE_COLOR_ORDER.indexOf(a.color) - CARE_COLOR_ORDER.indexOf(b.color);
    });
  }, [me?.hand, sortMode]);

  const selectedCards = useMemo(() => {
    const set = new Set(selectedCardIds);
    return sortedHand.filter((c) => set.has(c.id));
  }, [sortedHand, selectedCardIds]);

  const validApproaches = useMemo(
    () => getValidApproaches(selectedCards),
    [selectedCards]
  );

  const oddsBySlot = useMemo(() => {
    if (!gameState || !me || validApproaches.length === 0) return [null, null, null, null, null];
    return gameState.landscape.map((card) =>
      card ? getBestApproach(selectedCards, card, me.gears, approachOverride ?? undefined) : null
    );
  }, [gameState, me, selectedCards, validApproaches, approachOverride]);

  if (!gameState || !me || !opp) return null;

  const meColor = getPlayerColorMeta(me.colorId);
  const oppColor = getPlayerColorMeta(opp.colorId);
  const handFull = me.handCount >= me.handLimit;
  const hasWatermelon = me.gears.some((g) => g.gearEffect === 'draw_2_free');
  const activeTargetPreview =
    selectedTargetSlot !== null ? oddsBySlot[selectedTargetSlot] : null;
  const canCaptureNow =
    isMyTurn &&
    !actionLocked &&
    validApproaches.length > 0 &&
    selectedTargetSlot !== null &&
    Boolean(gameState.landscape[selectedTargetSlot]);

  const canSwapReload =
    isMyTurn && !actionLocked && handFull && selectedCardIds.length === 1;
  const canSimpleReload =
    isMyTurn && !actionLocked && !handFull && selectedCardIds.length === 0;

  const oppEmote = floatingEmotes.find((e) => e.playerId === opp.id);
  const myEmote = floatingEmotes.find((e) => e.playerId === me.id);

  return (
    <main className="relative flex flex-1 flex-col justify-between gap-2 overflow-hidden p-2 sm:px-4 sm:py-2.5">
      {/* 1. OPPONENT STRIP */}
      <section
        className="relative flex h-[74px] shrink-0 items-center justify-between gap-3 rounded-2xl border-2 bg-wood-50/95 px-3 shadow-panel"
        style={{ borderColor: oppColor.hex }}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border"
            style={{ backgroundColor: oppColor.softBg, borderColor: oppColor.border }}
          >
            <PetAvatar assetFile={opp.avatar} alt={opp.name} className="h-10 w-10" />
            {oppEmote && (
              <div className="animate-zw-emote pointer-events-none absolute -right-6 -top-4 z-20 rounded-xl border border-wood-300 bg-white p-1 shadow-card">
                <img
                  src={`/assets/emotes/${EMOTE_LIST.find((e) => e.key === oppEmote.emoteKey)?.file ?? 'emote_faceHappy.png'}`}
                  alt="emote"
                  className="h-7 w-7"
                />
              </div>
            )}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate font-display text-base font-extrabold text-wood-900">
                {opp.name}
              </span>
              {gameState.currentTurnPlayerId === opp.id && gameState.phase === 'playing' && (
                <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-black text-white animate-zw-pulse">
                  Đang đi
                </span>
              )}
              {!opp.connected && (
                <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                  Mất mạng
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-[11px] font-bold text-wood-600">
              <span className="inline-flex items-center gap-0.5 text-emerald-700">
                <Trophy className="h-3 w-3" /> {opp.vpFromAnimals} VP
              </span>
              <span>•</span>
              <span>{opp.animalCount} thú</span>
              <span>•</span>
              <span>{opp.handCount}/{opp.handLimit} lá</span>
            </div>
          </div>
        </div>

        {/* Opponent gears */}
        <div className="hidden items-center gap-1.5 md:flex">
          {opp.gears.map((g) => (
            <div
              key={g.id}
              title={`${g.name}: ${g.description}`}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-300 bg-sky-50 p-1"
            >
              <ZooCardArt card={g} className="h-8 w-8" />
            </div>
          ))}
        </div>

        {/* Opponent card backs */}
        <div className="flex items-center gap-1">
          <div className="relative flex items-center">
            {Array.from({ length: Math.min(opp.handCount, 6) }).map((_, i) => (
              <img
                key={i}
                src="/assets/board/cardBack_blue3.png"
                alt="Bài đối thủ"
                className="-ml-4 h-12 w-8 rounded border border-white object-cover shadow-sm first:ml-0"
              />
            ))}
          </div>
          {opp.handCount > 6 && (
            <span className="rounded-full bg-sky-700 px-1.5 py-0.5 text-[10px] font-black text-white">
              +{opp.handCount - 6}
            </span>
          )}
        </div>
      </section>

      {/* 2. CENTER ZOO LANDSCAPE MAT */}
      <section className="zoowood-meadow-mat flex min-h-0 flex-1 flex-col justify-center gap-2 rounded-3xl px-3 py-2.5">
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-950">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/80 px-2.5 py-0.5 shadow-sm">
              <Layers className="h-3.5 w-3.5 text-emerald-700" />
              Sở Thú còn: <b>{gameState.zooDeckCount}</b> lá
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/80 px-2.5 py-0.5 shadow-sm">
              <img
                src="/assets/board/cardBack_green3.png"
                alt="Care deck"
                className="h-4 w-3 rounded-[2px] object-cover"
              />
              Chăm Sóc: <b>{gameState.careDeckCount}</b>
              <span className="text-[10px] text-wood-600">
                (bỏ {gameState.careDiscardCount})
              </span>
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                gameState.finalTurnTriggered
                  ? 'bg-rose-600 text-white animate-zw-pulse'
                  : gameState.careDeckReshuffles === 1
                  ? 'bg-amber-200 text-amber-900'
                  : 'bg-emerald-700/15 text-emerald-900'
              }`}
            >
              {gameState.finalTurnTriggered
                ? 'Lượt cuối cùng!'
                : `Vòng bài ${gameState.careDeckReshuffles + 1}/2`}
            </span>
          </div>

          <div className="text-xs font-extrabold text-emerald-950">
            {isMyTurn ? (
              <span className="rounded-full bg-emerald-600 px-3 py-1 text-white shadow-sm">
                Lượt của bạn! Chọn lá bài hoặc Rút bài [Space]
              </span>
            ) : (
              <span className="rounded-full bg-white/80 px-3 py-1 text-wood-700">
                Chờ {opp.name} hành động...
              </span>
            )}
          </div>
        </div>

        {/* 5 Zoo Cards */}
        <div className="grid grid-cols-5 gap-2.5">
          {gameState.landscape.map((card, idx) => (
            <ZooLandscapeCard
              key={card ? `${card.id}_${idx}` : `empty_${idx}`}
              card={card}
              slotIndex={idx}
              selected={selectedTargetSlot === idx}
              selectable={isMyTurn && validApproaches.length > 0 && Boolean(card)}
              oddsPreview={oddsBySlot[idx]}
              onClick={() => {
                if (!card || !isMyTurn) return;
                audio.play('select_004');
                setTargetSlot(selectedTargetSlot === idx ? null : idx);
              }}
            />
          ))}
        </div>
      </section>

      {/* 3. PLAYER HAND & ACTION AREA */}
      <section
        className="relative flex shrink-0 flex-col gap-2 rounded-2xl border-2 bg-wood-50/95 px-3 py-2 shadow-panel"
        style={{ borderColor: meColor.hex }}
      >
        {/* Top bar of Player Area: stats, combo preview, gears, CTA */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border"
              style={{ backgroundColor: meColor.softBg, borderColor: meColor.border }}
            >
              <PetAvatar assetFile={me.avatar} alt={me.name} className="h-9 w-9" />
              {myEmote && (
                <div className="animate-zw-emote pointer-events-none absolute -right-5 -top-8 z-20 rounded-xl border border-wood-300 bg-white p-1 shadow-card">
                  <img
                    src={`/assets/emotes/${EMOTE_LIST.find((e) => e.key === myEmote.emoteKey)?.file ?? 'emote_faceHappy.png'}`}
                    alt="emote"
                    className="h-7 w-7"
                  />
                </div>
              )}
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-display text-sm font-extrabold text-wood-900">
                  {me.name} (Bạn)
                </span>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-800">
                  {me.vpFromAnimals} VP • {me.animalCount} thú
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                    handFull ? 'bg-rose-100 text-rose-700' : 'bg-wood-200 text-wood-700'
                  }`}
                >
                  {me.handCount}/{me.handLimit} lá
                </span>
              </div>

              {/* Smart Combo Detector */}
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                {selectedCards.length === 0 ? (
                  <span className="text-wood-500">
                    {handFull
                      ? 'Tay đầy! Chọn 1 lá để bỏ & rút, hoặc chọn tổ hợp Tương Tác.'
                      : 'Nhấn Rút bài [Space] hoặc chọn 1–6 lá hợp lệ để Tương Tác.'}
                  </span>
                ) : validApproaches.length === 0 ? (
                  <span className="text-rose-600">
                    Tổ hợp chưa hợp lệ (cần Sảnh / Bộ cùng số / Đồng chất)
                  </span>
                ) : (
                  <>
                    <span className="text-wood-700">
                      Tung <b>{selectedCards.length}</b> xúc xắc:
                    </span>
                    {validApproaches.map((ap) => {
                      const isActive =
                        activeTargetPreview?.approach === ap ||
                        (!activeTargetPreview && (approachOverride === ap || validApproaches[0] === ap));
                      return (
                        <button
                          key={ap}
                          type="button"
                          onClick={() => setApproachOverride(ap)}
                          className={`rounded-full border px-2 py-0 text-[10px] font-extrabold transition-transform active:scale-95 ${
                            isActive ? 'ring-1 ring-wood-900' : 'opacity-75'
                          }`}
                          style={{
                            backgroundColor: APPROACH_META[ap].bg,
                            borderColor: APPROACH_META[ap].border,
                            color: APPROACH_META[ap].color,
                          }}
                        >
                          {APPROACH_META[ap].label}
                        </button>
                      );
                    })}
                    {activeTargetPreview && (
                      <span
                        className={`rounded-full px-2 py-0 text-[10px] font-black ${getOddsBadgeClass(
                          activeTargetPreview.odds.percent
                        )}`}
                      >
                        {activeTargetPreview.odds.percent}% (cần {activeTargetPreview.threshold}
                        {activeTargetPreview.bonus > 0 ? `, +${activeTargetPreview.bonus}` : ''})
                      </span>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Owned Gears + Quick Emotes + Actions */}
          <div className="flex flex-wrap items-center gap-1.5">
            {me.gears.map((g) => {
              const isMelon = g.gearEffect === 'draw_2_free';
              return isMelon && isMyTurn ? (
                <button
                  key={g.id}
                  type="button"
                  disabled={actionLocked}
                  onClick={() => {
                    audio.play('power_up');
                    onUseWatermelon();
                  }}
                  title="Nhấn để dùng Dưa Hấu Giải Nhiệt: rút ngay 2 lá không mất lượt!"
                  className="inline-flex items-center gap-1 rounded-xl border-2 border-emerald-500 bg-emerald-50 px-2 py-1 text-[11px] font-extrabold text-emerald-800 shadow-sm transition-transform hover:scale-105 active:scale-95 animate-zw-pulse"
                >
                  <ZooCardArt card={g} className="h-6 w-6" />
                  <span>+2 lá</span>
                </button>
              ) : (
                <div
                  key={g.id}
                  title={`${g.name}: ${g.description}`}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-300 bg-sky-50 p-0.5"
                >
                  <ZooCardArt card={g} className="h-7 w-7" />
                </div>
              );
            })}

            {/* Compact quick emotes */}
            <div className="hidden items-center gap-0.5 rounded-xl border border-wood-200 bg-white px-1 py-0.5 xl:flex">
              {EMOTE_LIST.slice(0, 4).map((em) => (
                <button
                  key={em.key}
                  type="button"
                  title={`Gửi emote ${em.label}`}
                  onClick={() => {
                    audio.play('select_004');
                    onSendEmote(em.key);
                  }}
                  className="rounded-lg p-1 hover:bg-wood-100"
                >
                  <img
                    src={`/assets/emotes/${em.file}`}
                    alt={em.label}
                    className="h-5 w-5"
                  />
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                audio.play('cardSlide2');
                toggleSortMode();
              }}
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-wood-300 bg-white px-2.5 text-xs font-extrabold text-wood-800 hover:bg-wood-100"
              title="Đổi chế độ sắp xếp bài trên tay [S]"
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
              {sortMode === 'color' ? 'Màu' : 'Số'} [S]
            </button>

            {selectedCardIds.length > 0 && (
              <button
                type="button"
                onClick={() => clearSelection()}
                className="inline-flex h-9 items-center rounded-xl border border-wood-300 bg-white px-2.5 text-xs font-extrabold text-wood-700 hover:bg-wood-100"
                title="Bỏ chọn toàn bộ lá đang chọn [Esc]"
              >
                Bỏ chọn [Esc]
              </button>
            )}

            {/* PRIMARY CONTEXT CTA */}
            {canCaptureNow ? (
              <button
                type="button"
                onClick={() => {
                  onCapture(
                    selectedCardIds,
                    selectedTargetSlot!,
                    activeTargetPreview?.approach
                  );
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-black text-white shadow-btn transition-transform hover:bg-emerald-500 active:translate-y-0.5"
              >
                Tung {selectedCardIds.length} Xúc Xắc [Space]
              </button>
            ) : canSwapReload ? (
              <button
                type="button"
                onClick={() => onReload(selectedCardIds[0])}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 text-xs font-black text-white shadow-btn transition-transform hover:bg-amber-500 active:translate-y-0.5"
              >
                Bỏ 1 lá & Rút [Space]
              </button>
            ) : (
              <button
                type="button"
                disabled={!canSimpleReload}
                onClick={() => onReload()}
                className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-black text-white shadow-btn transition-transform ${
                  canSimpleReload
                    ? 'bg-sky-600 hover:bg-sky-500 active:translate-y-0.5'
                    : 'cursor-not-allowed bg-wood-300 text-wood-600 shadow-none'
                }`}
              >
                {handFull ? 'Đầy tay — Chọn Tương Tác' : 'Rút 1 Lá [Space]'}
              </button>
            )}
          </div>
        </div>

        {/* Hand cards row */}
        <div className="flex min-h-[118px] items-end justify-center gap-1.5 overflow-x-auto pb-1 pt-2">
          {sortedHand.map((card) => (
            <CareCardButton
              key={card.id}
              card={card}
              selected={selectedCardIds.includes(card.id)}
              onClick={() => {
                audio.playRandomCardSlide();
                toggleSelectCard(card.id);
              }}
            />
          ))}
        </div>
      </section>
    </main>
  );
}
