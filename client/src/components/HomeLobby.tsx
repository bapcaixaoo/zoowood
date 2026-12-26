import { useState } from 'react';
import { AVATARS } from '@zoowood/shared';
import { Check, Copy, LogIn, Play, Plus, Users } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';

export function HomeLobby() {
  const snapshot = useGameStore((s) => s.snapshot);
  const playerName = useGameStore((s) => s.playerName);
  const avatarId = useGameStore((s) => s.avatarId);
  const roomInput = useGameStore((s) => s.roomInput);
  const thumbs = useGameStore((s) => s.thumbnails);
  const connected = useGameStore((s) => s.connected);

  const setPlayerName = useGameStore((s) => s.setPlayerName);
  const setRoomInput = useGameStore((s) => s.setRoomInput);
  const updateLobbyProfile = useGameStore((s) => s.updateLobbyProfile);
  const createRoom = useGameStore((s) => s.createRoom);
  const joinRoom = useGameStore((s) => s.joinRoom);
  const toggleReady = useGameStore((s) => s.toggleReady);
  const startGame = useGameStore((s) => s.startGame);

  const [copied, setCopied] = useState(false);

  const inLobby = snapshot?.phase === 'lobby';
  const mySeat = snapshot?.mySeat ?? null;
  const me = inLobby && mySeat !== null ? snapshot.players.find((p) => p.seat === mySeat) : null;
  const opp = inLobby && mySeat !== null ? snapshot.players.find((p) => p.seat !== mySeat) : null;
  const takenAvatarId = opp?.avatarId ?? null;
  const canStart = inLobby && snapshot.players.length === 2 && snapshot.players.every((p) => p.ready);

  const copyLink = () => {
    if (!snapshot) return;
    const url = `${window.location.origin}/r/${snapshot.roomId}`;
    void navigator.clipboard?.writeText(url);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-end p-6 lg:p-10 pointer-events-none">
      {/* Left side stays open to show the rotating 3D Avatar on pedestal */}
      <div className="pointer-events-auto w-full max-w-md rounded-3xl bg-white/90 border-2 border-emerald-200 shadow-2xl p-5 text-slate-800">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h1 className="text-2xl font-black tracking-tight text-emerald-900">
              ZOOWOOD <span className="text-amber-500">3D</span>
            </h1>
            <p className="text-xs font-semibold text-slate-500">
              Board game Sở Thú 1v1 PvP · Chọn Avatar đại diện
            </p>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
              connected ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'
            }`}
          >
            {connected ? 'Trực tuyến' : 'Đang kết nối...'}
          </span>
        </div>

        {/* Name Input */}
        <label className="block mb-3">
          <span className="text-xs font-extrabold text-slate-700 mb-1 block">Tên hiển thị</span>
          <input
            value={playerName}
            onChange={(e) => {
              const val = e.target.value;
              setPlayerName(val);
            }}
            onBlur={() => {
              if (inLobby) updateLobbyProfile(playerName, undefined);
            }}
            maxLength={20}
            placeholder="Nhập tên của bạn..."
            className="w-full rounded-xl border-2 border-emerald-200 bg-white px-3 py-2 text-sm font-bold focus:outline-none focus:border-emerald-500"
          />
        </label>

        {/* Avatar-only Selector (NO color picker!) */}
        <div className="mb-3">
          <div className="text-xs font-extrabold text-slate-700 mb-1.5 flex justify-between">
            <span>Chọn Nhân Vật Avatar 3D</span>
            <span className="text-emerald-700">{AVATARS.find((a) => a.id === (me?.avatarId || avatarId))?.name}</span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {AVATARS.map((av) => {
              const active = (me?.avatarId || avatarId) === av.id;
              const locked = takenAvatarId === av.id;
              return (
                <button
                  key={av.id}
                  type="button"
                  disabled={locked}
                  onClick={() => updateLobbyProfile(undefined, av.id)}
                  title={locked ? `${av.name} (đối thủ đã chọn)` : `${av.name} · ${av.role}`}
                  className={`relative rounded-xl border-2 p-1 transition-all ${
                    active
                      ? 'border-emerald-500 bg-emerald-50 ring-2 ring-emerald-200 scale-[1.03]'
                      : locked
                        ? 'border-slate-200 bg-slate-100 opacity-40 cursor-not-allowed'
                        : 'border-slate-200 bg-white hover:border-amber-400'
                  }`}
                >
                  {thumbs[`avatar:${av.id}`] ? (
                    <img
                      src={thumbs[`avatar:${av.id}`]}
                      alt={av.name}
                      className="w-full aspect-square object-contain"
                    />
                  ) : (
                    <div className="w-full aspect-square flex items-center justify-center text-[10px] font-bold text-slate-400">
                      {av.name.slice(0, 2)}
                    </div>
                  )}
                  <div className="text-[9px] font-bold truncate text-center text-slate-700">
                    {av.name.split(' ').pop()}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {!inLobby ? (
          <div className="space-y-2.5 pt-2 border-t border-emerald-100">
            <button
              onClick={createRoom}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 text-sm font-black shadow-lg"
            >
              <Plus className="w-4 h-4" />
              <span>Tạo Phòng Mới</span>
            </button>
            <div className="flex gap-2">
              <input
                value={roomInput}
                onChange={(e) => setRoomInput(e.target.value)}
                maxLength={6}
                placeholder="MÃ PHÒNG"
                className="flex-1 rounded-xl border-2 border-amber-200 px-3 py-2 text-sm font-black tracking-widest uppercase text-center focus:outline-none focus:border-amber-500"
              />
              <button
                onClick={() => joinRoom(roomInput)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white px-4 py-2 text-sm font-black shadow"
              >
                <LogIn className="w-4 h-4" />
                <span>Vào</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3 pt-2 border-t border-emerald-100">
            <div className="flex items-center justify-between rounded-xl bg-amber-50 border border-amber-200 px-3 py-2">
              <div>
                <div className="text-[10px] font-bold uppercase text-amber-700">Mã phòng</div>
                <div className="text-lg font-black tracking-widest text-slate-900">{snapshot.roomId}</div>
              </div>
              <button
                onClick={copyLink}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-amber-300 hover:bg-amber-100 px-3 py-1.5 text-xs font-extrabold text-amber-900"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Đã copy' : 'Copy link'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {[me, opp].map((p, idx) => (
                <div
                  key={idx}
                  className={`rounded-xl border-2 p-2 flex items-center gap-2 ${
                    p?.ready ? 'border-emerald-400 bg-emerald-50' : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  {p ? (
                    <>
                      {thumbs[`avatar:${p.avatarId}`] && (
                        <img
                          src={thumbs[`avatar:${p.avatarId}`]}
                          alt={p.name}
                          className="w-9 h-9 rounded-lg bg-white border object-contain"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-black truncate">{p.name}</div>
                        <div className={`text-[10px] font-bold ${p.ready ? 'text-emerald-700' : 'text-slate-500'}`}>
                          {p.ready ? 'Đã sẵn sàng' : 'Chưa sẵn sàng'}
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-400 py-2">
                      <Users className="w-4 h-4" />
                      <span>Chờ đối thủ...</span>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <button
                onClick={toggleReady}
                className={`flex-1 rounded-xl py-2.5 text-sm font-black shadow ${
                  me?.ready
                    ? 'bg-slate-200 hover:bg-slate-300 text-slate-800'
                    : 'bg-sky-600 hover:bg-sky-700 text-white'
                }`}
              >
                {me?.ready ? 'Hủy Sẵn Sàng' : 'Sẵn Sàng'}
              </button>
              <button
                onClick={startGame}
                disabled={!canStart}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white py-2.5 text-sm font-black shadow"
              >
                <Play className="w-4 h-4" />
                <span>Bắt Đầu</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
