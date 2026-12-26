import { useState } from 'react';
import { Check, Copy, Play, PlusCircle, LogIn, Crown } from 'lucide-react';
import { AVATAR_PETS, PLAYER_COLORS, getPlayerColorMeta } from '@zoowood/shared';
import { useGameStore } from '../store/useGameStore';
import { audio } from '../lib/audio';
import { PetAvatar } from './AssetArt';

export function HomeLobby({
  urlRoomId,
  onCreateRoom,
  onJoinRoom,
  onUpdateProfile,
  onToggleReady,
  onStartGame,
}: {
  urlRoomId: string | null;
  onCreateRoom: () => void;
  onJoinRoom: (roomId: string) => void;
  onUpdateProfile: (partial: { name?: string; colorId?: string; avatar?: string }) => void;
  onToggleReady: () => void;
  onStartGame: () => void;
}) {
  const profile = useGameStore((s) => s.profile);
  const gameState = useGameStore((s) => s.gameState);
  const playerId = useGameStore((s) => s.playerId);
  const showToast = useGameStore((s) => s.showToast);

  const [joinInput, setJoinInput] = useState(urlRoomId ?? '');
  const [copied, setCopied] = useState(false);

  const inLobby = Boolean(gameState && gameState.phase === 'lobby');
  const me = gameState?.players.find((p) => p.id === playerId) ?? null;
  const opp = gameState?.players.find((p) => p.id !== playerId) ?? null;
  const takenColorId = opp?.colorId ?? null;
  const canStart =
    inLobby &&
    Boolean(me?.isHost) &&
    gameState!.players.length === 2 &&
    gameState!.players.every((p) => p.ready);

  const copyLink = async () => {
    if (!gameState) return;
    const url = `${window.location.origin}/r/${gameState.roomId}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      audio.play('confirmation_002');
      showToast('Đã sao chép link phòng!', 'success');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast(`Link phòng: ${url}`, 'info');
    }
  };

  return (
    <div className="flex flex-1 items-center justify-center overflow-hidden p-3 sm:p-5">
      <div className="grid w-full max-w-5xl grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Personalization Card */}
        <section className="rounded-3xl border-2 border-wood-300 bg-wood-50 p-4 shadow-card lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h1 className="font-display text-2xl font-extrabold leading-tight text-wood-900">
                ZOOWOOD 1v1
              </h1>
              <p className="text-xs font-medium text-wood-600">
                Board game thẻ bài & xúc xắc Sở Thú • Tối ưu 60 FPS máy yếu
              </p>
            </div>
            <span className="rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-extrabold text-emerald-800">
              PvP Trực Tuyến
            </span>
          </div>

          {/* Name Input */}
          <div className="mb-3">
            <label className="mb-1 block text-xs font-extrabold uppercase tracking-wide text-wood-700">
              Tên hiển thị
            </label>
            <input
              type="text"
              maxLength={20}
              value={profile.name}
              onChange={(e) => {
                const name = e.target.value;
                onUpdateProfile({ name });
              }}
              placeholder="Nhập tên của bạn..."
              className="w-full rounded-xl border-2 border-wood-300 bg-white px-3 py-2 text-sm font-bold text-wood-900 outline-none focus:border-emerald-500"
            />
          </div>

          {/* 8 High-contrast Colors */}
          <div className="mb-3">
            <div className="mb-1.5 text-xs font-extrabold uppercase tracking-wide text-wood-700">
              Màu đại diện (8 màu tương phản cao)
            </div>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
              {PLAYER_COLORS.map((c) => {
                const active = (inLobby ? me?.colorId : profile.colorId) === c.id;
                const locked = takenColorId === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    disabled={locked}
                    onClick={() => {
                      audio.play('select_004');
                      onUpdateProfile({ colorId: c.id });
                    }}
                    title={locked ? `${c.label} (đối thủ đang dùng)` : c.label}
                    className={`relative flex h-9 items-center justify-center rounded-xl border-2 transition-transform active:scale-95 ${
                      active
                        ? 'scale-105 border-wood-900 ring-2 ring-wood-900/20'
                        : locked
                        ? 'cursor-not-allowed border-wood-200 opacity-35'
                        : 'border-white hover:scale-105'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  >
                    {active && <Check className="h-4 w-4 text-white drop-shadow" />}
                    {locked && (
                      <span className="text-[10px] font-black text-white">✕</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 12 3D-Baked Pet Avatars */}
          <div>
            <div className="mb-1.5 text-xs font-extrabold uppercase tracking-wide text-wood-700">
              Avatar thú cưng 3D ({AVATAR_PETS.length} con vật)
            </div>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
              {AVATAR_PETS.map((pet) => {
                const active = (inLobby ? me?.avatar : profile.avatar) === pet.id;
                return (
                  <button
                    key={pet.id}
                    type="button"
                    onClick={() => {
                      audio.play('select_004');
                      onUpdateProfile({ avatar: pet.id });
                    }}
                    className={`flex flex-col items-center rounded-2xl border-2 p-1.5 transition-transform active:scale-95 ${
                      active
                        ? 'border-emerald-600 bg-emerald-50 shadow-sm'
                        : 'border-wood-200 bg-white hover:border-wood-400'
                    }`}
                  >
                    <PetAvatar assetFile={pet.assetFile} alt={pet.label} className="h-11 w-11" />
                    <span className="mt-0.5 w-full truncate text-center text-[10px] font-bold text-wood-800">
                      {pet.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right: Create/Join OR Waiting Room */}
        <section className="flex flex-col justify-between rounded-3xl border-2 border-wood-300 bg-wood-50 p-4 shadow-card lg:col-span-5">
          {!inLobby ? (
            <div className="flex h-full flex-col justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-extrabold text-wood-900">
                  Bắt đầu trận đấu
                </h2>
                <p className="mt-1 text-xs font-medium leading-relaxed text-wood-600">
                  Tạo phòng riêng 1v1 và gửi link cho bạn bè. Không có Bot AI, mọi thao tác bài & xúc xắc do server xử lý công bằng 100%.
                </p>

                <button
                  type="button"
                  onClick={() => {
                    audio.play('confirmation_002');
                    onCreateRoom();
                  }}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3.5 text-base font-extrabold text-white shadow-btn transition-transform hover:bg-emerald-500 active:translate-y-0.5"
                >
                  <PlusCircle className="h-5 w-5" />
                  Tạo Phòng 1v1 Mới
                </button>

                <div className="my-4 flex items-center gap-2 text-[11px] font-bold text-wood-500">
                  <div className="h-px flex-1 bg-wood-200" />
                  <span>HOẶC VÀO PHÒNG CÓ SẴN</span>
                  <div className="h-px flex-1 bg-wood-200" />
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!joinInput.trim()) return;
                    audio.play('click1');
                    onJoinRoom(joinInput.trim().toUpperCase());
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    maxLength={6}
                    value={joinInput}
                    onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
                    placeholder="MÃ PHÒNG"
                    className="flex-1 rounded-xl border-2 border-wood-300 bg-white px-3 py-2.5 text-center font-display text-base font-extrabold tracking-widest text-wood-900 outline-none focus:border-sky-500"
                  />
                  <button
                    type="submit"
                    className="flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-extrabold text-white shadow-btn transition-transform hover:bg-sky-500 active:translate-y-0.5"
                  >
                    <LogIn className="h-4 w-4" />
                    Vào
                  </button>
                </form>
              </div>

              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-[11px] font-medium text-amber-900">
                <div className="font-extrabold text-amber-800">Mẹo phím tắt nhanh:</div>
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                  <span><b>Space</b>: Hành động chính</span>
                  <span><b>Esc</b>: Đóng / Bỏ chọn</span>
                  <span><b>S</b>: Xếp bài</span>
                  <span><b>M</b>: Nhạc</span>
                  <span><b>N</b>: Đổi bài</span>
                  <span><b>F</b>: Toàn màn hình</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex h-full flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                      Phòng chờ 1v1
                    </div>
                    <h2 className="font-display text-2xl font-extrabold tracking-wider text-wood-900">
                      #{gameState!.roomId}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={copyLink}
                    className="inline-flex items-center gap-1.5 rounded-xl border-2 border-wood-300 bg-white px-3 py-2 text-xs font-extrabold text-wood-800 shadow-sm transition-transform hover:bg-wood-100 active:scale-95"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        Đã chép
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy link
                      </>
                    )}
                  </button>
                </div>

                {/* Players list */}
                <div className="mt-3 space-y-2.5">
                  {[0, 1].map((idx) => {
                    const p = gameState!.players[idx];
                    if (!p) {
                      return (
                        <div
                          key={idx}
                          className="flex h-[74px] items-center justify-center rounded-2xl border-2 border-dashed border-wood-300 bg-white/60 text-xs font-bold text-wood-500"
                        >
                          Đang chờ người chơi thứ 2 vào link phòng...
                        </div>
                      );
                    }
                    const col = getPlayerColorMeta(p.colorId);
                    return (
                      <div
                        key={p.id}
                        className="flex items-center gap-3 rounded-2xl border-2 bg-white p-2.5 shadow-sm"
                        style={{ borderColor: col.hex }}
                      >
                        <div
                          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl"
                          style={{ backgroundColor: col.softBg }}
                        >
                          <PetAvatar assetFile={p.avatar} alt={p.name} className="h-10 w-10" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-sm font-extrabold text-wood-900">
                              {p.name}
                            </span>
                            {p.isHost && (
                              <Crown className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                            )}
                            {p.id === playerId && (
                              <span className="rounded bg-wood-200 px-1.5 text-[10px] font-bold text-wood-700">
                                Bạn
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-semibold text-wood-500">
                            {col.label} • {p.connected ? 'Trực tuyến' : 'Mất kết nối'}
                          </div>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                            p.ready
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {p.ready ? 'Sẵn sàng' : 'Đang chờ'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                {!me?.isHost && (
                  <button
                    type="button"
                    onClick={() => {
                      audio.play('ready');
                      onToggleReady();
                    }}
                    className={`w-full rounded-2xl px-4 py-3 text-base font-extrabold text-white shadow-btn transition-transform active:translate-y-0.5 ${
                      me?.ready ? 'bg-amber-500 hover:bg-amber-400' : 'bg-emerald-600 hover:bg-emerald-500'
                    }`}
                  >
                    {me?.ready ? 'Hủy Sẵn Sàng' : 'Sẵn Sàng Chiến!'}
                  </button>
                )}

                {me?.isHost && (
                  <button
                    type="button"
                    disabled={!canStart}
                    onClick={() => {
                      audio.play('go');
                      onStartGame();
                    }}
                    className={`flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3.5 text-base font-extrabold text-white shadow-btn transition-transform ${
                      canStart
                        ? 'bg-emerald-600 hover:bg-emerald-500 active:translate-y-0.5'
                        : 'cursor-not-allowed bg-wood-300 text-wood-600 shadow-none'
                    }`}
                  >
                    <Play className="h-5 w-5 fill-current" />
                    {gameState!.players.length < 2
                      ? 'Đang chờ đối thủ...'
                      : canStart
                      ? 'Bắt Đầu Ván Đấu!'
                      : 'Chờ đối thủ bấm Sẵn sàng'}
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
