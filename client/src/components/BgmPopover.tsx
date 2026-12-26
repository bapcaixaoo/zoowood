import { useEffect, useState } from 'react';
import { Music, SkipForward, Volume2, VolumeX, X } from 'lucide-react';
import { audio } from '../lib/audio';
import { tetBgm, type BgmState } from '../lib/tetBgm';

export function BgmPopover({ onClose }: { onClose: () => void }) {
  const [bgm, setBgm] = useState<BgmState>(() => tetBgm.getState());
  const [sfxVol, setSfxVol] = useState(() => audio.getVolume());
  const [sfxMute, setSfxMute] = useState(() => audio.isMuted());

  useEffect(() => tetBgm.subscribe(setBgm), []);

  return (
    <div className="fixed top-14 right-3 z-50 w-72 rounded-2xl bg-white/95 border border-amber-200 shadow-xl p-3.5 text-slate-800">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5 font-extrabold text-sm text-rose-700">
          <Music className="w-4 h-4" />
          <span>Nhạc Tết Sôi Động</span>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded-lg hover:bg-slate-100 text-slate-500"
          aria-label="Đóng"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 mb-3">
        <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700">Đang phát</div>
        <div className="text-sm font-bold text-slate-800 truncate">{bgm.trackTitle}</div>
        <div className="flex items-center gap-2 mt-2">
          <button
            onClick={() => tetBgm.toggleMute()}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold ${
              bgm.muted
                ? 'bg-slate-200 text-slate-700'
                : 'bg-rose-500 text-white hover:bg-rose-600'
            }`}
          >
            {bgm.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            <span>{bgm.muted ? 'Bật [M]' : 'Tắt [M]'}</span>
          </button>
          <button
            onClick={() => tetBgm.shuffleNext()}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 text-white hover:bg-amber-600 px-2.5 py-1.5 text-xs font-bold"
          >
            <SkipForward className="w-3.5 h-3.5" />
            <span>Bài khác [N]</span>
          </button>
        </div>
      </div>

      <div className="space-y-2.5 text-xs">
        <label className="block">
          <div className="flex justify-between font-bold text-slate-600 mb-1">
            <span>Âm lượng Nhạc nền</span>
            <span>{Math.round(bgm.volume * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={bgm.volume}
            onChange={(e) => tetBgm.setVolume(Number(e.target.value))}
            className="w-full accent-rose-500"
          />
        </label>

        <label className="block">
          <div className="flex justify-between font-bold text-slate-600 mb-1">
            <span className="inline-flex items-center gap-1.5">
              Âm lượng Hiệu ứng SFX
              <button
                type="button"
                onClick={() => {
                  const m = audio.toggleMute();
                  setSfxMute(m);
                }}
                className="underline text-emerald-700"
              >
                {sfxMute ? 'Bật' : 'Tắt'}
              </button>
            </span>
            <span>{sfxMute ? 'Tắt' : `${Math.round(sfxVol * 100)}%`}</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={sfxVol}
            onChange={(e) => {
              const v = Number(e.target.value);
              setSfxVol(v);
              audio.setVolume(v);
              if (sfxMute && v > 0) {
                audio.setMuted(false);
                setSfxMute(false);
              }
            }}
            className="w-full accent-emerald-600"
          />
        </label>
      </div>
    </div>
  );
}
