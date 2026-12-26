import crypto from 'node:crypto';
import type { Server } from 'socket.io';
import {
  AVATAR_PETS,
  PLAYER_COLORS,
  type FxCue,
  type PlayerProfile,
} from '@zoowood/shared';
import { GameEngine, type InternalPlayer } from './GameEngine.js';

const GC_INTERVAL_MS = 60_000;
const EMPTY_ROOM_TTL_MS = 90_000;
const FINISHED_ROOM_TTL_MS = 5 * 60_000;
const FINISHED_ALL_DISCONNECTED_TTL_MS = 15_000;
const STALE_ROOM_TTL_MS = 25 * 60_000;

export interface Room {
  id: string;
  engine: GameEngine;
  createdAt: number;
  lastActivityAt: number;
  emptySince: number | null;
}

function generateRoomId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function sanitizeName(raw: string): string {
  const trimmed = (raw || '').trim().slice(0, 20);
  return trimmed.length > 0 ? trimmed : 'Khách Sở Thú';
}

function validAvatar(avatar: string): string {
  return AVATAR_PETS.some((p) => p.id === avatar) ? avatar : AVATAR_PETS[0].id;
}

function validColor(colorId: string): string {
  return PLAYER_COLORS.some((c) => c.id === colorId) ? colorId : PLAYER_COLORS[0].id;
}

function pickAvailableColor(preferred: string, taken: Set<string>): string {
  const pref = validColor(preferred);
  if (!taken.has(pref)) return pref;
  const fallback = PLAYER_COLORS.find((c) => !taken.has(c.id));
  return fallback ? fallback.id : pref;
}

export class RoomManager {
  private rooms = new Map<string, Room>();
  private socketToRoom = new Map<string, { roomId: string; playerId: string }>();
  private io: Server;
  private gcTimer: NodeJS.Timeout;

  constructor(io: Server) {
    this.io = io;
    this.gcTimer = setInterval(() => this.runGc(), GC_INTERVAL_MS);
  }

  stop() {
    clearInterval(this.gcTimer);
    for (const room of this.rooms.values()) {
      room.engine.clearAllTimers();
    }
    this.rooms.clear();
  }

  getRoomCount(): number {
    return this.rooms.size;
  }

  getRoom(roomId: string): Room | undefined {
    return this.rooms.get(roomId.toUpperCase());
  }

  getBinding(socketId: string): { room: Room; player: InternalPlayer } | null {
    const bind = this.socketToRoom.get(socketId);
    if (!bind) return null;
    const room = this.rooms.get(bind.roomId);
    if (!room) return null;
    const player = room.engine.players.find((p) => p.id === bind.playerId);
    if (!player) return null;
    return { room, player };
  }

  touch(room: Room) {
    room.lastActivityAt = Date.now();
  }

  broadcastState(room: Room) {
    for (const p of room.engine.players) {
      if (p.socketId) {
        this.io.to(p.socketId).emit('game:state', room.engine.getStateForPlayer(p.id));
      }
    }
  }

  broadcastFx(room: Room, cue: FxCue) {
    this.io.to(room.id).emit('game:fx', cue);
  }

  createRoom(socketId: string, profile: PlayerProfile, existingToken?: string): { room: Room; player: InternalPlayer } {
    this.leaveCurrentRoom(socketId);

    let roomId = generateRoomId();
    while (this.rooms.has(roomId)) roomId = generateRoomId();

    const engine = new GameEngine(roomId, {
      onStateChange: () => {
        const r = this.rooms.get(roomId);
        if (r) {
          this.touch(r);
          this.broadcastState(r);
        }
      },
      onFxCue: (cue) => {
        const r = this.rooms.get(roomId);
        if (r) this.broadcastFx(r, cue);
      },
    });

    const now = Date.now();
    const room: Room = {
      id: roomId,
      engine,
      createdAt: now,
      lastActivityAt: now,
      emptySince: null,
    };

    const player: InternalPlayer = {
      id: `p_${crypto.randomBytes(6).toString('hex')}`,
      sessionToken: existingToken || crypto.randomBytes(16).toString('hex'),
      socketId,
      name: sanitizeName(profile.name),
      colorId: validColor(profile.colorId),
      avatar: validAvatar(profile.avatar),
      connected: true,
      ready: true,
      isHost: true,
      hand: [],
      capturedAnimals: [],
      gears: [],
    };

    engine.players.push(player);
    engine.addLog({
      kind: 'system',
      text: `${player.name} đã tạo phòng ${roomId}. Chia sẻ link để mời bạn chơi!`,
    });

    this.rooms.set(roomId, room);
    this.socketToRoom.set(socketId, { roomId, playerId: player.id });
    return { room, player };
  }

  joinRoom(
    socketId: string,
    rawRoomId: string,
    profile: PlayerProfile,
    sessionToken?: string
  ): { ok: true; room: Room; player: InternalPlayer; reconnected: boolean } | { ok: false; error: string } {
    const roomId = (rawRoomId || '').trim().toUpperCase();
    const room = this.rooms.get(roomId);
    if (!room) {
      return { ok: false, error: 'Phòng không tồn tại hoặc đã hết hạn.' };
    }

    // Check reconnect via sessionToken
    if (sessionToken) {
      const existing = room.engine.players.find((p) => p.sessionToken === sessionToken);
      if (existing) {
        if (existing.socketId && existing.socketId !== socketId) {
          this.socketToRoom.delete(existing.socketId);
        }
        existing.socketId = socketId;
        existing.connected = true;
        room.emptySince = null;
        this.touch(room);
        this.socketToRoom.set(socketId, { roomId, playerId: existing.id });
        room.engine.addLog({
          kind: 'system',
          text: `${existing.name} đã kết nối lại.`,
        });
        this.broadcastState(room);
        return { ok: true, room, player: existing, reconnected: true };
      }
    }

    if (room.engine.players.length >= 2) {
      return { ok: false, error: 'Phòng đã đủ 2 người chơi.' };
    }

    this.leaveCurrentRoom(socketId);

    const takenColors = new Set(room.engine.players.map((p) => p.colorId));
    const player: InternalPlayer = {
      id: `p_${crypto.randomBytes(6).toString('hex')}`,
      sessionToken: sessionToken || crypto.randomBytes(16).toString('hex'),
      socketId,
      name: sanitizeName(profile.name),
      colorId: pickAvailableColor(profile.colorId, takenColors),
      avatar: validAvatar(profile.avatar),
      connected: true,
      ready: false,
      isHost: false,
      hand: [],
      capturedAnimals: [],
      gears: [],
    };

    room.engine.players.push(player);
    room.emptySince = null;
    this.touch(room);
    this.socketToRoom.set(socketId, { roomId, playerId: player.id });
    room.engine.addLog({
      kind: 'system',
      text: `${player.name} đã tham gia phòng!`,
    });
    this.broadcastState(room);
    return { ok: true, room, player, reconnected: false };
  }

  updateProfile(socketId: string, profile: Partial<PlayerProfile>): { ok: boolean; error?: string } {
    const bound = this.getBinding(socketId);
    if (!bound) return { ok: false, error: 'Chưa ở trong phòng.' };
    const { room, player } = bound;

    if (profile.name !== undefined) {
      player.name = sanitizeName(profile.name);
    }
    if (profile.avatar !== undefined) {
      player.avatar = validAvatar(profile.avatar);
    }
    if (profile.colorId !== undefined) {
      const targetColor = validColor(profile.colorId);
      const takenByOther = room.engine.players.some(
        (p) => p.id !== player.id && p.colorId === targetColor
      );
      if (takenByOther) {
        return { ok: false, error: 'Màu này đã được đối thủ chọn!' };
      }
      player.colorId = targetColor;
    }

    this.touch(room);
    this.broadcastState(room);
    return { ok: true };
  }

  toggleReady(socketId: string): { ok: boolean; error?: string } {
    const bound = this.getBinding(socketId);
    if (!bound) return { ok: false, error: 'Chưa ở trong phòng.' };
    const { room, player } = bound;
    if (room.engine.phase !== 'lobby') {
      return { ok: false, error: 'Ván đấu đang diễn ra.' };
    }
    player.ready = !player.ready;
    this.touch(room);
    this.broadcastState(room);
    return { ok: true };
  }

  startGame(socketId: string): { ok: boolean; error?: string } {
    const bound = this.getBinding(socketId);
    if (!bound) return { ok: false, error: 'Chưa ở trong phòng.' };
    const { room, player } = bound;
    if (!player.isHost) {
      return { ok: false, error: 'Chỉ chủ phòng mới có thể bắt đầu ván đấu.' };
    }
    if (room.engine.players.length !== 2) {
      return { ok: false, error: 'Cần đủ 2 người chơi trong phòng.' };
    }
    if (!room.engine.players.every((p) => p.ready)) {
      return { ok: false, error: 'Cả 2 người chơi cần nhấn Sẵn sàng trước!' };
    }
    this.touch(room);
    return room.engine.startGame();
  }

  rematch(socketId: string): { ok: boolean; error?: string } {
    const bound = this.getBinding(socketId);
    if (!bound) return { ok: false, error: 'Chưa ở trong phòng.' };
    const { room } = bound;
    if (room.engine.phase !== 'finished') {
      return { ok: false, error: 'Ván đấu chưa kết thúc.' };
    }
    if (room.engine.players.length !== 2) {
      return { ok: false, error: 'Cần đủ 2 người chơi để đấu lại.' };
    }
    this.touch(room);
    return room.engine.startGame();
  }

  leaveCurrentRoom(socketId: string) {
    const bind = this.socketToRoom.get(socketId);
    if (!bind) return;
    this.socketToRoom.delete(socketId);

    const room = this.rooms.get(bind.roomId);
    if (!room) return;
    const player = room.engine.players.find((p) => p.id === bind.playerId);
    if (!player) return;

    player.connected = false;
    player.socketId = null;

    if (room.engine.players.every((p) => !p.connected)) {
      room.emptySince = Date.now();
    }
    this.broadcastState(room);
  }

  private runGc() {
    const now = Date.now();
    for (const [id, room] of this.rooms.entries()) {
      const allDisconnected =
        room.engine.players.length === 0 || room.engine.players.every((p) => !p.connected);

      const shouldDeleteFinished =
        room.engine.phase === 'finished' &&
        room.engine.finishedAt !== null &&
        (now - room.engine.finishedAt > FINISHED_ROOM_TTL_MS ||
          (allDisconnected && now - (room.emptySince ?? room.engine.finishedAt) > FINISHED_ALL_DISCONNECTED_TTL_MS));

      const shouldDeleteEmpty =
        allDisconnected && room.emptySince !== null && now - room.emptySince > EMPTY_ROOM_TTL_MS;

      const shouldDeleteStale = now - room.lastActivityAt > STALE_ROOM_TTL_MS;

      if (shouldDeleteFinished || shouldDeleteEmpty || shouldDeleteStale) {
        room.engine.clearAllTimers();
        for (const p of room.engine.players) {
          if (p.socketId) this.socketToRoom.delete(p.socketId);
        }
        this.rooms.delete(id);
      }
    }
  }
}
