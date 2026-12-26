import { randomBytes } from 'node:crypto';
import type { Server } from 'socket.io';
import { GameEngine } from './GameEngine.js';

const GC_INTERVAL_MS = 60_000;
const FINISHED_TTL_MS = 5 * 60_000;
const FINISHED_EMPTY_TTL_MS = 15_000;
const EMPTY_TTL_MS = 90_000;
const STALE_TTL_MS = 25 * 60_000;

function generateRoomId(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(6);
  let out = '';
  for (let i = 0; i < 6; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

export class RoomManager {
  private rooms: Map<string, GameEngine> = new Map();
  private io: Server;
  private gcTimer: ReturnType<typeof setInterval>;

  constructor(io: Server) {
    this.io = io;
    this.gcTimer = setInterval(() => this.runGc(), GC_INTERVAL_MS);
  }

  createRoom(): GameEngine {
    let id = generateRoomId();
    while (this.rooms.has(id)) id = generateRoomId();
    const engine = new GameEngine(id, () => this.broadcastRoom(id));
    this.rooms.set(id, engine);
    return engine;
  }

  getRoom(roomId: string): GameEngine | undefined {
    return this.rooms.get(roomId.toUpperCase());
  }

  getRoomCount(): number {
    return this.rooms.size;
  }

  broadcastRoom(roomId: string): void {
    const room = this.rooms.get(roomId);
    if (!room) return;
    const sockets = this.io.sockets.adapter.rooms.get(roomId);
    if (!sockets) return;
    for (const sid of sockets) {
      const sock = this.io.sockets.sockets.get(sid);
      const sessionId = sock?.data?.sessionId as string | undefined;
      if (!sock || !sessionId) continue;
      sock.emit('game:state', room.getSnapshotFor(sessionId));
    }
  }

  handleDisconnect(socketId: string, roomId?: string): void {
    if (roomId) {
      this.rooms.get(roomId)?.disconnect(socketId);
    } else {
      for (const room of this.rooms.values()) {
        room.disconnect(socketId);
      }
    }
  }

  private runGc(): void {
    const now = Date.now();
    for (const [id, room] of this.rooms.entries()) {
      const connected = room.getConnectedCount();
      const finished = room.getPhase() === 'finished';

      let shouldDelete = false;
      if (finished) {
        if (connected === 0 && room.allDisconnectedAt !== null && now - room.allDisconnectedAt >= FINISHED_EMPTY_TTL_MS) {
          shouldDelete = true;
        } else if (room.finishedAt !== null && now - room.finishedAt >= FINISHED_TTL_MS) {
          shouldDelete = true;
        }
      } else if (connected === 0 && room.allDisconnectedAt !== null && now - room.allDisconnectedAt >= EMPTY_TTL_MS) {
        shouldDelete = true;
      } else if (now - room.lastActivityAt >= STALE_TTL_MS) {
        shouldDelete = true;
      }

      if (shouldDelete) {
        room.destroy();
        this.rooms.delete(id);
      }
    }
  }

  destroy(): void {
    clearInterval(this.gcTimer);
    for (const room of this.rooms.values()) {
      room.destroy();
    }
    this.rooms.clear();
  }
}
