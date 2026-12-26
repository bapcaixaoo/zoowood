import { useEffect, useState } from 'react';
import {
  BookOpen,
  Maximize2,
  Minimize2,
  MessageSquare,
  Music,
  Shuffle,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { TET_BGM_TRACKS } from '@zoowood/shared';
import { tetBgm, type BgmSnapshot } from '../lib/tetBgm';
import { audio } from '../lib/audio';
import { useGameStore } from '../store/useGameStore';
import { TurnCountdown } from './TurnCountdown';

export function TopUtilityBar({
  roomId,
  inGame = false,
  onToggleFullscreen,
  isFullscreen,
}: {
  roomId?: string;
  inGame?: boolean;
  onToggleFullscreen: () => void;
  isFullscreen: boolean;
}) {
  const [bgm, setBgm] = useState<BgmSnapshot>(() => tetBgm.getSnapshot());
  const bgmOpen = useGameStore((s) => s.bgmPopoverOpen);
  const setBgmOpen = useGameStore((s) => s.setBgmPopoverOpen);
  const rulesOpen = useGameStore((s) => s.rulesOpen);
  const setRulesOpen = useGameStore((s) => s.setRulesOpen);
  const chatOpen = useGameStore((s) => s.chatOpen);
  const setChatOpen = useGameStore((s) => s.setChatOpen);
  const unreadChatCount = useGameStore((s) => s.unreadChatCount);
  const graphicsMode = useGameStore((s) => s.graphicsMode);
  const setGraphicsMode = useGameStore((s) => s.setGraphicsMode);
  const sfxEnabled = useGameStore((s) => s.sfxEnabled);
  const sfxVolume = useGameStore((s) => s.sfxVolume);
  const setSfx = useGameStore((s) => s.setSfx);
  const turnNumber = useGameStore((s) => s.gameState?.turnNumber ?? 0);

  useEffect(() => tetBgm.subscribe(setBgm), []);

  const currentTrack = TET_BGM_TRACKS[bgm.currentTrackIndex] ?? TET_BGM_TRACKS[0];

  return (
    <header className="zoowood-wood-bar relative z-30 flex h-11 shrink-0 items-center justify-between px-3">
      {/* Brand + Room */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex items-center gap-1.5 font-display text-lg font-extrabold tracking-tight text-wood-800">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-sm text-white shadow-sm">
            Z
          </span>
          <span className="hidden sm:inline">ZOOWOOD</span>
        </div>
        {roomId && (
          <span className="rounded-full border border-wood-300 bg-white px-2.5 py-0.5 text-[11px] font-bold text-wood-700">
            Phòng #{roomId}
          </span>
        )}
        {inGame && (
          <div className="flex items-center gap-2">
            <span className="hidden md:inline rounded-full bg-wood-200/80 px-2 py-0.5 text-[11px] font-bold text-wood-800">
              Lượt {turnNumber}
            </span>
            <TurnCountdown />
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="flex items-center gap-1.5">
        {/* Tet BGM Popover Trigger */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              audio.play('click1');
              setBgmOpen(!bgmOpen);
            }}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2 text-xs font-bold transition-transform active:scale-95 ${
              bgm.enabled && bgm.isPlaying
                ? 'border-rose-300 bg-rose-50 text-rose-700'
                : 'border-wood-300 bg-white text-wood-700 hover:bg-wood-50'
            }`}
            title="Nhạc Tết Shuffle [M] bật/tắt • [N] đổi bài"
          >
            <Music className="h-3.5 w-3.5" />
            <span className="hidden max-w-[115px] truncate md:inline">
              {bgm.enabled ? currentTrack.title : 'Nhạc tắt'}
            </span>
            <kbd className="hidden rounded bg-black/5 px-1 text-[10px] font-semibold lg:inline">
              M
            </kbd>
          </button>

          {bgmOpen && (
            <div className="animate-zw-pop absolute right-0 top-10 z-50 w-72 rounded-2xl border-2 border-wood-300 bg-wood-50 p-3 shadow-card-lift">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-rose-600">
                    Nhạc Tết Shuffle ({bgm.currentTrackIndex + 1}/16)
                  </div>
                  <div className="truncate text-sm font-extrabold text-wood-900">
                    {currentTrack.title}
                  </div>
                </div>
                <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                  {bgm.enabled ? (bgm.isPlaying ? 'Đang phát' : 'Sẵn sàng') : 'Đã tắt'}
                </span>
              </div>

              <div className="mb-3 flex gap-1.5">
                <button
                  type="button"
                  onClick={() => tetBgm.toggleMute()}
                  className={`flex flex-1 items-center justify-center gap-1 rounded-xl border px-2 py-1.5 text-xs font-bold transition-transform active:scale-95 ${
                    bgm.enabled
                      ? 'border-rose-300 bg-rose-500 text-white'
                      : 'border-wood-300 bg-white text-wood-800'
                  }`}
                >
                  {bgm.enabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                  {bgm.enabled ? 'Tắt nhạc' : 'Bật nhạc'} [M]
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audio.play('click1');
                    tetBgm.shuffleNext();
                  }}
                  className="flex flex-1 items-center justify-center gap-1 rounded-xl border border-amber-400 bg-amber-100 px-2 py-1.5 text-xs font-bold text-amber-900 transition-transform active:scale-95 hover:bg-amber-200"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  Đổi bài [N]
                </button>
              </div>

              <div className="space-y-2.5 border-t border-wood-200 pt-2.5">
                <label className="block">
                  <div className="mb-0.5 flex items-center justify-between text-[11px] font-bold text-wood-700">
                    <span>Âm lượng Nhạc nền (BGM)</span>
                    <span className="tabular-nums">{bgm.volume}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={bgm.volume}
                    onChange={(e) => tetBgm.setVolume(Number(e.target.value))}
                    className="h-1.5 w-full cursor-pointer accent-rose-500"
                  />
                </label>

                <label className="block">
                  <div className="mb-0.5 flex items-center justify-between text-[11px] font-bold text-wood-700">
                    <span className="flex items-center gap-1.5">
                      Hiệu ứng âm thanh (SFX)
                      <button
                        type="button"
                        onClick={() => setSfx(!sfxEnabled, sfxVolume)}
                        className={`rounded px-1.5 py-0 text-[10px] font-bold ${
                          sfxEnabled ? 'bg-emerald-100 text-emerald-800' : 'bg-wood-200 text-wood-600'
                        }`}
                      >
                        {sfxEnabled ? 'BẬT' : 'TẮT'}
                      </button>
                    </span>
                    <span className="tabular-nums">{sfxVolume}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={sfxVolume}
                    onChange={(e) => setSfx(true, Number(e.target.value))}
                    className="h-1.5 w-full cursor-pointer accent-emerald-600"
                  />
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Graphics Mode */}
        <button
          type="button"
          onClick={() => {
            audio.play('click1');
            setGraphicsMode(graphicsMode === 'pretty' ? 'lite' : 'pretty');
          }}
          className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-xs font-bold transition-transform active:scale-95 ${
            graphicsMode === 'pretty'
              ? 'border-amber-300 bg-amber-50 text-amber-800'
              : 'border-sky-300 bg-sky-50 text-sky-800'
          }`}
          title="Chuyển chế độ đồ họa Đẹp / Siêu nhẹ"
        >
          {graphicsMode === 'pretty' ? (
            <Sparkles className="h-3.5 w-3.5" />
          ) : (
            <Zap className="h-3.5 w-3.5" />
          )}
          <span className="hidden md:inline">
            {graphicsMode === 'pretty' ? 'Đẹp' : 'Nhẹ'}
          </span>
        </button>

        {/* Rules */}
        <button
          type="button"
          onClick={() => {
            audio.play('click1');
            setRulesOpen(!rulesOpen);
          }}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-wood-300 bg-white px-2 text-xs font-bold text-wood-700 transition-transform hover:bg-wood-50 active:scale-95"
          title="Luật chơi & Phím tắt"
        >
          <BookOpen className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Luật</span>
        </button>

        {/* Chat/Log */}
        {roomId && (
          <button
            type="button"
            onClick={() => {
              audio.play('click1');
              setChatOpen(!chatOpen);
            }}
            className="relative inline-flex h-8 items-center gap-1 rounded-lg border border-wood-300 bg-white px-2 text-xs font-bold text-wood-700 transition-transform hover:bg-wood-50 active:scale-95"
            title="Chat & Nhật ký ván đấu"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Chat</span>
            {unreadChatCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-extrabold text-white">
                {unreadChatCount}
              </span>
            )}
          </button>
        )}

        {/* Fullscreen */}
        <button
          type="button"
          onClick={() => {
            audio.play('click1');
            onToggleFullscreen();
          }}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-wood-300 bg-white px-2 text-xs font-bold text-wood-700 transition-transform hover:bg-wood-50 active:scale-95"
          title="Toàn màn hình [F]"
        >
          {isFullscreen ? (
            <Minimize2 className="h-3.5 w-3.5" />
          ) : (
            <Maximize2 className="h-3.5 w-3.5" />
          )}
          <kbd className="hidden rounded bg-black/5 px-1 text-[10px] font-semibold lg:inline">
            F
          </kbd>
        </button>
      </div>
    </header>
  );
}
