import { ZOO_CARD_MAP } from '@zoowood/shared';
import { ShieldCheck, Sparkles } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';

export function EventBannerOverlay() {
  const banner = useGameStore((s) => s.activeEventBanner);
  if (!banner) return null;
  const def = ZOO_CARD_MAP[banner.cardId];

  return (
    <div className="pointer-events-none fixed inset-x-0 top-20 z-40 flex justify-center px-4">
      <div className="flex items-center gap-3 rounded-[24px] bg-gradient-to-r from-[#FFF8D6] via-[#FFFDF5] to-[#E0F2FE] border-2 border-b-[4px] border-amber-400 shadow-2xl px-5 py-3 max-w-lg animate-pop">
        {def?.itemImage && (
          <img
            src={`/assets/items/${def.itemImage}`}
            alt={banner.title}
            className="w-12 h-12 object-contain shrink-0"
          />
        )}
        <div>
          <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-amber-700">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Sự Kiện Sở Thú</span>
          </div>
          <div className="font-cute text-lg font-extrabold text-slate-900 leading-tight">{banner.title}</div>
          <div className="text-xs font-semibold text-slate-600">{banner.description}</div>
          {banner.shielded && (
            <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-100 border border-emerald-300 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
              <ShieldCheck className="w-3 h-3" />
              <span>Tượng Hộ Mệnh bảo vệ bạn!</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
