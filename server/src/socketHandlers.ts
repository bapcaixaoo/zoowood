import type { Server, Socket } from 'socket.io';
import {
  EMOTE_LIST,
  type Approach,
  type PlayerProfile,
} from '@zoowood/shared';
import type { RoomManager } from './RoomManager.js';

const validEmoteKeys = new Set(EMOTE_LIST.map((e) => e.key));

function ack(cb: unknown, res: unknown) {
  if (typeof cb === 'function') {
    (cb as (r: unknown) => void)(res);
  }
}

export function registerSocketHandlers(io: Server, roomManager: RoomManager) {
  io.on('connection', (socket: Socket) => {
    let lastEmoteAt = 0;

    socket.on(
      'room:create',
      (payload: { profile: PlayerProfile; sessionToken?: string }, cb?: (res: unknown) => void) => {
        const { room, player } = roomManager.createRoom(
          socket.id,
          payload?.profile ?? { name: 'Người chơi 1', colorId: 'coral', avatar: 'animal-tiger' },
          payload?.sessionToken
        );
        socket.join(room.id);
        roomManager.broadcastState(room);
        ack(cb, {
          ok: true,
          roomId: room.id,
          playerId: player.id,
          sessionToken: player.sessionToken,
          state: room.engine.getStateForPlayer(player.id),
        });
      }
    );

    socket.on(
      'room:join',
      (
        payload: { roomId: string; profile: PlayerProfile; sessionToken?: string },
        cb?: (res: unknown) => void
      ) => {
        const res = roomManager.joinRoom(
          socket.id,
          payload?.roomId ?? '',
          payload?.profile ?? { name: 'Người chơi 2', colorId: 'ocean', avatar: 'animal-fox' },
          payload?.sessionToken
        );
        if (!res.ok) {
          ack(cb, res);
          return;
        }
        socket.join(res.room.id);
        ack(cb, {
          ok: true,
          roomId: res.room.id,
          playerId: res.player.id,
          sessionToken: res.player.sessionToken,
          reconnected: res.reconnected,
          state: res.room.engine.getStateForPlayer(res.player.id),
        });
      }
    );

    socket.on(
      'room:updateProfile',
      (payload: Partial<PlayerProfile>, cb?: (res: unknown) => void) => {
        const res = roomManager.updateProfile(socket.id, payload ?? {});
        ack(cb, res);
      }
    );

    socket.on('room:toggleReady', (cb?: (res: unknown) => void) => {
      const res = roomManager.toggleReady(socket.id);
      ack(cb, res);
    });

    socket.on('room:start', (cb?: (res: unknown) => void) => {
      const res = roomManager.startGame(socket.id);
      ack(cb, res);
    });

    socket.on('room:rematch', (cb?: (res: unknown) => void) => {
      const res = roomManager.rematch(socket.id);
      ack(cb, res);
    });

    socket.on(
      'game:reload',
      (payload: { discardCardId?: string } | undefined, cb?: (res: unknown) => void) => {
        const bound = roomManager.getBinding(socket.id);
        if (!bound) return ack(cb, { ok: false, error: 'Chưa vào phòng.' });
        roomManager.touch(bound.room);
        const res = bound.room.engine.reload(bound.player.id, payload?.discardCardId);
        ack(cb, res);
      }
    );

    socket.on(
      'game:capture',
      (
        payload: { cardIds: string[]; targetSlotIndex: number; approach?: Approach },
        cb?: (res: unknown) => void
      ) => {
        const bound = roomManager.getBinding(socket.id);
        if (!bound) return ack(cb, { ok: false, error: 'Chưa vào phòng.' });
        roomManager.touch(bound.room);
        const res = bound.room.engine.capture(
          bound.player.id,
          payload?.cardIds ?? [],
          payload?.targetSlotIndex ?? -1,
          payload?.approach
        );
        ack(cb, res);
      }
    );

    socket.on('game:useWatermelon', (cb?: (res: unknown) => void) => {
      const bound = roomManager.getBinding(socket.id);
      if (!bound) return ack(cb, { ok: false, error: 'Chưa vào phòng.' });
      roomManager.touch(bound.room);
      const res = bound.room.engine.useWatermelon(bound.player.id);
      ack(cb, res);
    });

    socket.on(
      'game:usePumpkin',
      (payload: { diceIndices: number[] }, cb?: (res: unknown) => void) => {
        const bound = roomManager.getBinding(socket.id);
        if (!bound) return ack(cb, { ok: false, error: 'Chưa vào phòng.' });
        roomManager.touch(bound.room);
        const res = bound.room.engine.usePumpkin(bound.player.id, payload?.diceIndices ?? []);
        ack(cb, res);
      }
    );

    socket.on('game:useNectar', (cb?: (res: unknown) => void) => {
      const bound = roomManager.getBinding(socket.id);
      if (!bound) return ack(cb, { ok: false, error: 'Chưa vào phòng.' });
      roomManager.touch(bound.room);
      const res = bound.room.engine.useNectar(bound.player.id);
      ack(cb, res);
    });

    socket.on('game:useCanoe', (cb?: (res: unknown) => void) => {
      const bound = roomManager.getBinding(socket.id);
      if (!bound) return ack(cb, { ok: false, error: 'Chưa vào phòng.' });
      roomManager.touch(bound.room);
      const res = bound.room.engine.useCanoe(bound.player.id);
      ack(cb, res);
    });

    socket.on('game:confirmCapture', (cb?: (res: unknown) => void) => {
      const bound = roomManager.getBinding(socket.id);
      if (!bound) return ack(cb, { ok: false, error: 'Chưa vào phòng.' });
      roomManager.touch(bound.room);
      const res = bound.room.engine.confirmCapture(bound.player.id);
      ack(cb, res);
    });

    socket.on(
      'game:failDiscard',
      (payload: { cardId: string }, cb?: (res: unknown) => void) => {
        const bound = roomManager.getBinding(socket.id);
        if (!bound) return ack(cb, { ok: false, error: 'Chưa vào phòng.' });
        roomManager.touch(bound.room);
        const res = bound.room.engine.failDiscard(bound.player.id, payload?.cardId ?? '');
        ack(cb, res);
      }
    );

    socket.on(
      'game:eventChoice',
      (payload: { cardId: string }, cb?: (res: unknown) => void) => {
        const bound = roomManager.getBinding(socket.id);
        if (!bound) return ack(cb, { ok: false, error: 'Chưa vào phòng.' });
        roomManager.touch(bound.room);
        const res = bound.room.engine.submitEventChoice(bound.player.id, payload?.cardId ?? '');
        ack(cb, res);
      }
    );

    socket.on(
      'chat:send',
      (payload: { text: string }, cb?: (res: unknown) => void) => {
        const bound = roomManager.getBinding(socket.id);
        if (!bound) return ack(cb, { ok: false, error: 'Chưa vào phòng.' });
        const clean = (payload?.text ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 200);
        if (!clean) return ack(cb, { ok: false });
        roomManager.touch(bound.room);
        bound.room.engine.addLog({
          kind: 'chat',
          senderId: bound.player.id,
          senderName: bound.player.name,
          senderColorId: bound.player.colorId,
          text: clean,
        });
        roomManager.broadcastState(bound.room);
        ack(cb, { ok: true });
      }
    );

    socket.on('emote:send', (payload: { emoteKey: string }) => {
      const bound = roomManager.getBinding(socket.id);
      if (!bound) return;
      const now = Date.now();
      if (now - lastEmoteAt < 800) return;
      const key = payload?.emoteKey ?? '';
      if (!validEmoteKeys.has(key)) return;
      lastEmoteAt = now;
      io.to(bound.room.id).emit('emote:broadcast', {
        id: `em_${now}_${bound.player.id}`,
        playerId: bound.player.id,
        emoteKey: key,
        ts: now,
      });
    });

    socket.on('disconnect', () => {
      roomManager.leaveCurrentRoom(socket.id);
    });
  });
}
