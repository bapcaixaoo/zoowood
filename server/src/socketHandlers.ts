import type { Server, Socket } from 'socket.io';
import {
  EMOTE_LIST,
  type Approach,
  type PlayerProfile,
} from '@zoowood/shared';
import type { RoomManager } from './RoomManager.js';

const validEmoteKeys = new Set(EMOTE_LIST.map((e) => e.key));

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
        cb?.({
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
          cb?.(res);
          return;
        }
        socket.join(res.room.id);
        cb?.({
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
        cb?.(roomManager.updateProfile(socket.id, payload ?? {}));
      }
    );

    socket.on('room:toggleReady', (cb?: (res: unknown) => void) => {
      cb?.(roomManager.toggleReady(socket.id));
    });

    socket.on('room:start', (cb?: (res: unknown) => void) => {
      cb?.(roomManager.startGame(socket.id));
    });

    socket.on('room:rematch', (cb?: (res: unknown) => void) => {
      cb?.(roomManager.rematch(socket.id));
    });

    socket.on(
      'game:reload',
      (payload: { discardCardId?: string } | undefined, cb?: (res: unknown) => void) => {
        const bound = roomManager.getBinding(socket.id);
        if (!bound) return cb?.({ ok: false, error: 'Chưa vào phòng.' });
        roomManager.touch(bound.room);
        cb?.(bound.room.engine.reload(bound.player.id, payload?.discardCardId));
      }
    );

    socket.on(
      'game:capture',
      (
        payload: { cardIds: string[]; targetSlotIndex: number; approach?: Approach },
        cb?: (res: unknown) => void
      ) => {
        const bound = roomManager.getBinding(socket.id);
        if (!bound) return cb?.({ ok: false, error: 'Chưa vào phòng.' });
        roomManager.touch(bound.room);
        cb?.(
          bound.room.engine.capture(
            bound.player.id,
            payload?.cardIds ?? [],
            payload?.targetSlotIndex ?? -1,
            payload?.approach
          )
        );
      }
    );

    socket.on('game:useWatermelon', (cb?: (res: unknown) => void) => {
      const bound = roomManager.getBinding(socket.id);
      if (!bound) return cb?.({ ok: false, error: 'Chưa vào phòng.' });
      roomManager.touch(bound.room);
      cb?.(bound.room.engine.useWatermelon(bound.player.id));
    });

    socket.on(
      'game:usePumpkin',
      (payload: { diceIndices: number[] }, cb?: (res: unknown) => void) => {
        const bound = roomManager.getBinding(socket.id);
        if (!bound) return cb?.({ ok: false, error: 'Chưa vào phòng.' });
        roomManager.touch(bound.room);
        cb?.(bound.room.engine.usePumpkin(bound.player.id, payload?.diceIndices ?? []));
      }
    );

    socket.on('game:useNectar', (cb?: (res: unknown) => void) => {
      const bound = roomManager.getBinding(socket.id);
      if (!bound) return cb?.({ ok: false, error: 'Chưa vào phòng.' });
      roomManager.touch(bound.room);
      cb?.(bound.room.engine.useNectar(bound.player.id));
    });

    socket.on('game:useCanoe', (cb?: (res: unknown) => void) => {
      const bound = roomManager.getBinding(socket.id);
      if (!bound) return cb?.({ ok: false, error: 'Chưa vào phòng.' });
      roomManager.touch(bound.room);
      cb?.(bound.room.engine.useCanoe(bound.player.id));
    });

    socket.on('game:confirmCapture', (cb?: (res: unknown) => void) => {
      const bound = roomManager.getBinding(socket.id);
      if (!bound) return cb?.({ ok: false, error: 'Chưa vào phòng.' });
      roomManager.touch(bound.room);
      cb?.(bound.room.engine.confirmCapture(bound.player.id));
    });

    socket.on(
      'game:failDiscard',
      (payload: { cardId: string }, cb?: (res: unknown) => void) => {
        const bound = roomManager.getBinding(socket.id);
        if (!bound) return cb?.({ ok: false, error: 'Chưa vào phòng.' });
        roomManager.touch(bound.room);
        cb?.(bound.room.engine.failDiscard(bound.player.id, payload?.cardId ?? ''));
      }
    );

    socket.on(
      'game:eventChoice',
      (payload: { cardId: string }, cb?: (res: unknown) => void) => {
        const bound = roomManager.getBinding(socket.id);
        if (!bound) return cb?.({ ok: false, error: 'Chưa vào phòng.' });
        roomManager.touch(bound.room);
        cb?.(bound.room.engine.submitEventChoice(bound.player.id, payload?.cardId ?? ''));
      }
    );

    socket.on(
      'chat:send',
      (payload: { text: string }, cb?: (res: unknown) => void) => {
        const bound = roomManager.getBinding(socket.id);
        if (!bound) return cb?.({ ok: false, error: 'Chưa vào phòng.' });
        const clean = (payload?.text ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 200);
        if (!clean) return cb?.({ ok: false });
        roomManager.touch(bound.room);
        bound.room.engine.addLog({
          kind: 'chat',
          senderId: bound.player.id,
          senderName: bound.player.name,
          senderColorId: bound.player.colorId,
          text: clean,
        });
        roomManager.broadcastState(bound.room);
        cb?.({ ok: true });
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
