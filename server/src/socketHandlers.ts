import type { ApproachType } from '@zoowood/shared';
import type { Server, Socket } from 'socket.io';
import type { RoomManager } from './RoomManager.js';

type AckFn = (res: { ok: boolean; error?: string; roomId?: string }) => void;

function reply(ack: unknown, payload: { ok: boolean; error?: string; roomId?: string }): void {
  if (typeof ack === 'function') (ack as AckFn)(payload);
}

export function registerSocketHandlers(io: Server, rooms: RoomManager): void {
  io.on('connection', (socket: Socket) => {
    const leaveCurrentRoom = () => {
      const oldRoom = socket.data.roomId as string | undefined;
      if (oldRoom) {
        socket.leave(oldRoom);
        rooms.handleDisconnect(socket.id, oldRoom);
        socket.data.roomId = undefined;
      }
    };

    socket.on(
      'room:create',
      (payload: { sessionId: string; name?: string; avatarId?: string }, ack?: AckFn) => {
        if (!payload?.sessionId) return reply(ack, { ok: false, error: 'Thiếu sessionId.' });
        leaveCurrentRoom();
        const room = rooms.createRoom();
        socket.data.sessionId = payload.sessionId;
        socket.data.roomId = room.roomId;
        socket.join(room.roomId);
        const res = room.join(payload.sessionId, socket.id, payload.name, payload.avatarId);
        reply(ack, res.ok ? { ok: true, roomId: room.roomId } : res);
      },
    );

    socket.on(
      'room:join',
      (payload: { roomId: string; sessionId: string; name?: string; avatarId?: string }, ack?: AckFn) => {
        if (!payload?.roomId || !payload?.sessionId) {
          return reply(ack, { ok: false, error: 'Thiếu mã phòng hoặc sessionId.' });
        }
        const room = rooms.getRoom(payload.roomId);
        if (!room) return reply(ack, { ok: false, error: 'Phòng không tồn tại hoặc đã hết hạn.' });
        leaveCurrentRoom();
        socket.data.sessionId = payload.sessionId;
        socket.data.roomId = room.roomId;
        socket.join(room.roomId);
        const res = room.join(payload.sessionId, socket.id, payload.name, payload.avatarId);
        if (!res.ok) {
          socket.leave(room.roomId);
          socket.data.roomId = undefined;
          return reply(ack, res);
        }
        reply(ack, { ok: true, roomId: room.roomId });
      },
    );

    const getContext = () => {
      const roomId = socket.data.roomId as string | undefined;
      const sessionId = socket.data.sessionId as string | undefined;
      if (!roomId || !sessionId) return null;
      const room = rooms.getRoom(roomId);
      if (!room) return null;
      return { room, sessionId };
    };

    socket.on('room:profile', (payload: { name?: string; avatarId?: string }, ack?: AckFn) => {
      const ctx = getContext();
      if (!ctx) return reply(ack, { ok: false, error: 'Chưa vào phòng.' });
      reply(ack, ctx.room.updateProfile(ctx.sessionId, payload?.name, payload?.avatarId));
    });

    socket.on('room:ready', (payload: { ready: boolean }, ack?: AckFn) => {
      const ctx = getContext();
      if (!ctx) return reply(ack, { ok: false, error: 'Chưa vào phòng.' });
      reply(ack, ctx.room.setReady(ctx.sessionId, Boolean(payload?.ready)));
    });

    socket.on('room:start', (_payload: unknown, ack?: AckFn) => {
      const ctx = getContext();
      if (!ctx) return reply(ack, { ok: false, error: 'Chưa vào phòng.' });
      reply(ack, ctx.room.startGame(ctx.sessionId));
    });

    socket.on('game:draw', (payload: { discardCardId?: string } | undefined, ack?: AckFn) => {
      const ctx = getContext();
      if (!ctx) return reply(ack, { ok: false, error: 'Chưa vào phòng.' });
      reply(ack, ctx.room.drawAction(ctx.sessionId, payload?.discardCardId));
    });

    socket.on(
      'game:capture',
      (
        payload: { slotIndex: number; approach: ApproachType; cardIds: string[] },
        ack?: AckFn,
      ) => {
        const ctx = getContext();
        if (!ctx) return reply(ack, { ok: false, error: 'Chưa vào phòng.' });
        reply(
          ack,
          ctx.room.attemptCapture(
            ctx.sessionId,
            Number(payload?.slotIndex),
            payload?.approach,
            Array.isArray(payload?.cardIds) ? payload.cardIds : [],
          ),
        );
      },
    );

    socket.on(
      'game:roll_gear',
      (payload: { action: 'reroll' | 'boost' | 'confirm'; diceIndices?: number[] }, ack?: AckFn) => {
        const ctx = getContext();
        if (!ctx) return reply(ack, { ok: false, error: 'Chưa vào phòng.' });
        reply(ack, ctx.room.resolveRollGear(ctx.sessionId, payload?.action, payload?.diceIndices));
      },
    );

    socket.on(
      'game:fail_choice',
      (payload: { useRescue: boolean; discardCardId?: string }, ack?: AckFn) => {
        const ctx = getContext();
        if (!ctx) return reply(ack, { ok: false, error: 'Chưa vào phòng.' });
        reply(
          ack,
          ctx.room.resolveFailChoice(ctx.sessionId, Boolean(payload?.useRescue), payload?.discardCardId),
        );
      },
    );

    socket.on('game:free_gear', (payload: { gearCardId: string }, ack?: AckFn) => {
      const ctx = getContext();
      if (!ctx) return reply(ack, { ok: false, error: 'Chưa vào phòng.' });
      reply(ack, ctx.room.useFreeGear(ctx.sessionId, payload?.gearCardId));
    });

    socket.on('game:event_choice', (payload: { cardId: string }, ack?: AckFn) => {
      const ctx = getContext();
      if (!ctx) return reply(ack, { ok: false, error: 'Chưa vào phòng.' });
      reply(ack, ctx.room.resolveEventChoice(ctx.sessionId, payload?.cardId));
    });

    socket.on('game:emote', (payload: { emoteId: string }, ack?: AckFn) => {
      const ctx = getContext();
      if (!ctx) return reply(ack, { ok: false, error: 'Chưa vào phòng.' });
      reply(ack, ctx.room.sendEmote(ctx.sessionId, payload?.emoteId));
    });

    socket.on('game:chat', (payload: { text: string }, ack?: AckFn) => {
      const ctx = getContext();
      if (!ctx) return reply(ack, { ok: false, error: 'Chưa vào phòng.' });
      reply(ack, ctx.room.sendChat(ctx.sessionId, String(payload?.text ?? '')));
    });

    socket.on('game:rematch', (_payload: unknown, ack?: AckFn) => {
      const ctx = getContext();
      if (!ctx) return reply(ack, { ok: false, error: 'Chưa vào phòng.' });
      reply(ack, ctx.room.rematch(ctx.sessionId));
    });

    socket.on('disconnect', () => {
      const roomId = socket.data.roomId as string | undefined;
      rooms.handleDisconnect(socket.id, roomId);
    });
  });
}
