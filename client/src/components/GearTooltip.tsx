import { ZOO_CARD_MAP } from '@zoowood/shared';
import { ShieldCheck, Sparkles, Zap } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';

const GEAR_USAGE_HINTS: Record<string, string> = {
  feed_plus2: 'Tự động cộng thêm +2 vào tổng điểm mỗi khi bạn chọn cách tiếp cận Cho Ăn (Sảnh).',
  play_plus2: 'Tự động cộng thêm +2 vào tổng điểm mỗi khi bạn chọn cách tiếp cận Chơi Đùa (Cùng số).',
  train_plus2: 'Tự động cộng thêm +2 vào tổng điểm mỗi khi bạn chọn cách tiếp cận Huấn Luyện (Đồng chất).',
  all_plus1: 'Tự động cộng thêm +1 vào tổng điểm cho mọi lượt tương tác Sở Thú.',
  hand_limit_11: 'Tự động nâng giới hạn bài tối đa trên tay bạn từ 9 lá lên 11 lá.',
  event_shield: 'Tự động miễn nhiễm hoàn toàn các Sự Kiện bất lợi (Mưa Rừng, Trao Đổi Quà).',
  reroll_2: 'Sau khi tung xúc xắc chưa đủ điểm, chọn 1–2 viên để tung lại miễn phí (dùng 1 lần).',
  boost_plus2: 'Sau khi tung xúc xắc chưa đủ điểm, kích hoạt để cộng ngay +2 điểm vào lượt tung (dùng 1 lần).',
  draw_2_free: 'Trong lượt của bạn, bấm trực tiếp vào món đồ trên chuồng hoặc nút nhanh để rút ngay 2 lá không mất lượt.',
  rescue_boat: 'Khi tung trượt ngưỡng, kích hoạt để giữ lại toàn bộ bài đã đánh và rút bù 1 lá mới.',
};

export function GearTooltip() {
  const hovered = useGameStore((s) => s.hoveredGear);
  const snapshot = useGameStore((s) => s.snapshot);
  if (!hovered) return null;

  const def = ZOO_CARD_MAP[hovered.cardId];
  if (!def || def.kind !== 'gear') return null;

  const isPerm = def.gearMode === 'permanent';
  const isMyTurn = snapshot?.phase === 'playing' && snapshot.mySeat === snapshot.turnSeat;
  const isFreeMelon = def.gearEffect === 'draw_2_free';

  let statusText = 'Thu phục để gắn lên chuồng';
  if (hovered.owner === 'my') {
    if (isPerm) statusText = 'Đang kích hoạt (Nội tại)';
    else if (isFreeMelon && isMyTurn && !snapshot?.pending) statusText = 'Sẵn sàng · Bấm để dùng ngay!';
    else statusText = 'Sẵn sàng kích hoạt ở nhịp phù hợp';
  } else if (hovered.owner === 'opp') {
    statusText = isPerm ? 'Nội tại của đối thủ' : 'Trang bị 1 lần của đối thủ';
  }

  // Clamp tooltip position inside viewport
  const cardW = 276;
  const cardH = 162;
  const left = Math.max(12, Math.min(window.innerWidth - cardW - 12, hovered.x + 14));
  const top = Math.max(12, Math.min(window.innerHeight - cardH - 12, hovered.y + 14));

  return (
    <div
      style={{ left, top, width: cardW }}
      className="pointer-events-none fixed z-[70] rounded-2xl bg-[#FFFDF5] border-2 border-b-4 border-amber-400 shadow-2xl p-3 text-slate-800 animate-pop"
    >
      <div className="flex items-start gap-2.5">
        <div
          className={`w-12 h-12 rounded-xl border-2 flex items-center justify-center shrink-0 cute-polka ${
            isPerm ? 'bg-emerald-50 border-emerald-300' : 'bg-amber-50 border-amber-300'
          }`}
        >
          {def.itemImage && (
            <img src={`/assets/items/${def.itemImage}`} alt={def.name} className="w-9 h-9 object-contain" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-cute text-base font-extrabold leading-tight text-slate-900">
            {def.name}
          </div>
          <div
            className={`mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold border ${
              isPerm
                ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                : 'bg-amber-100 text-amber-800 border-amber-300'
            }`}
          >
            {isPerm ? <ShieldCheck className="w-3 h-3" /> : <Zap className="w-3 h-3" />}
            <span>{isPerm ? 'Nội tại (Vĩnh viễn)' : 'Dùng 1 lần (Kích hoạt)'}</span>
          </div>
        </div>
      </div>

      <p className="mt-2 text-[11px] leading-relaxed font-semibold text-slate-700">
        {(def.gearEffect && GEAR_USAGE_HINTS[def.gearEffect]) || def.description}
      </p>

      <div className="mt-2 inline-flex items-center gap-1 rounded-lg bg-sky-50 border border-sky-200 px-2 py-1 text-[10px] font-extrabold text-sky-800">
        <Sparkles className="w-3 h-3 text-sky-500" />
        <span>{statusText}</span>
      </div>
    </div>
  );
}
