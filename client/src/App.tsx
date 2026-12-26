import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getBestApproach, type Approach, type EmotePayload, type FxCue, type SanitizedGameState } from '@zoowood/shared';
import { getSocket } from './lib/socket';
import { audio } from './lib/audio';
import { tetBgm } from './lib/tetBgm';
import { useGameStore } from './store/useGameStore';
import { PixelFxOverlay, triggerPixelFx } from './fx/PixelFxOverlay';
import { TopUtilityBar } from './components/TopUtilityBar';
import { HomeLobby } from './components/HomeLobby';
import { GameBoard } from './components/GameBoard';
import { CaptureOverlay } from './components/CaptureOverlay';
import { EventBannerModal } from './components/EventBannerModal';
import { GameOverModal } from './components/GameOverModal';
import { RulesModal } from './components/RulesModal';
import { EmoteChatDrawer } from './components/EmoteChatDrawer';

function getRoomIdFromPath(): string | null {
  const m = window.location.pathname.match(/^\/r\/([A-Za-z0-9]{4,8})\/?$/);
  return m ? m[1].toUpperCase() : null;
}

export function App() {
  const [urlRoomId] = useState<string | null>(() => getRoomIdFromPath());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const autoJoinedRef = useRef(false);

  const gameState = useGameStore((s) => s.gameState);
  const playerId = useGameStore((s) => s.playerId);
  const toast = useGameStore((s) => s.toast);

  const socket = useMemo(() => getSocket(), []);

  // Unlock Tet BGM on first click/tap anywhere
  useEffect(() => {
    const onFirstPointer = () => {
      tetBgm.unlockAndMaybeStart();
    };
    window.addEventListener('pointerdown', onFirstPointer, { once: true });
    return () => window.removeEventListener('pointerdown', onFirstPointer);
  }, []);

  // Fullscreen listener
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => undefined);
    } else {
      document.exitFullscreen?.().catch(() => undefined);
    }
  }, []);

  // Socket event wiring + auto-reconnect on /r/:roomId
  useEffect(() => {
    const onConnect = () => {
      useGameStore.getState().setConnected(true);
      const savedRoom = getRoomIdFromPath();
      const { sessionToken, profile } = useGameStore.getState();
      if (savedRoom && sessionToken && !autoJoinedRef.current) {
        autoJoinedRef.current = true;
        socket.emit(
          'room:join',
          { roomId: savedRoom, profile, sessionToken },
          (res: { ok: boolean; playerId?: string; sessionToken?: string; state?: SanitizedGameState }) => {
            if (res?.ok && res.playerId && res.sessionToken && res.state) {
              useGameStore.getState().setIdentity(res.playerId, res.sessionToken);
              useGameStore.getState().setGameState(res.state);
            }
          }
        );
      }
    };

    const onDisconnect = () => {
      useGameStore.getState().setConnected(false);
    };

    const onState = (state: SanitizedGameState) => {
      const prev = useGameStore.getState().gameState;
      useGameStore.getState().setGameState(state);

      // End-of-game voiceover + BGM ducking
      if (prev?.phase !== 'finished' && state.phase === 'finished' && state.scoreSummary) {
        tetBgm.duck(5000);
        const pid = useGameStore.getState().playerId;
        if (state.scoreSummary.winnerId === 'tie') {
          audio.play('its_a_tie');
        } else if (state.scoreSummary.winnerId === pid) {
          audio.play('you_win');
        } else {
          audio.play('you_lose');
        }
      }
    };

    const onFx = (cue: FxCue) => {
      if (cue.sound) audio.play(cue.sound);
      if (cue.voice) audio.play(cue.voice);
      if (cue.isLegendary) tetBgm.duck(3800);

      let x = 0.5;
      let y = 0.44;
      if (cue.target === 'slot' && typeof cue.slotIndex === 'number') {
        x = 0.14 + cue.slotIndex * 0.18;
        y = 0.46;
      } else if (cue.target === 'player') {
        const isMe = cue.playerId === useGameStore.getState().playerId;
        x = 0.5;
        y = isMe ? 0.78 : 0.18;
      }
      triggerPixelFx({
        effects: cue.effects,
        x,
        y,
        scale: cue.isLegendary ? 3.2 : 2.5,
      });
    };

    const onEmote = (em: EmotePayload) => {
      useGameStore.getState().pushEmote(em);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('game:state', onState);
    socket.on('game:fx', onFx);
    socket.on('emote:broadcast', onEmote);

    if (socket.connected) onConnect();

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('game:state', onState);
      socket.off('game:fx', onFx);
      socket.off('emote:broadcast', onEmote);
    };
  }, [socket]);

  // Actions
  const handleCreateRoom = useCallback(() => {
    const { profile, sessionToken } = useGameStore.getState();
    socket.emit(
      'room:create',
      { profile, sessionToken },
      (res: { ok: boolean; roomId?: string; playerId?: string; sessionToken?: string; state?: SanitizedGameState; error?: string }) => {
        if (!res?.ok || !res.roomId || !res.playerId || !res.sessionToken || !res.state) {
          useGameStore.getState().showToast(res?.error ?? 'Không thể tạo phòng.', 'error');
          return;
        }
        useGameStore.getState().setIdentity(res.playerId, res.sessionToken);
        useGameStore.getState().setGameState(res.state);
        window.history.replaceState({}, '', `/r/${res.roomId}`);
      }
    );
  }, [socket]);

  const handleJoinRoom = useCallback(
    (roomId: string) => {
      const { profile, sessionToken } = useGameStore.getState();
      socket.emit(
        'room:join',
        { roomId, profile, sessionToken },
        (res: { ok: boolean; roomId?: string; playerId?: string; sessionToken?: string; state?: SanitizedGameState; error?: string }) => {
          if (!res?.ok || !res.roomId || !res.playerId || !res.sessionToken || !res.state) {
            audio.play('error_004');
            useGameStore.getState().showToast(res?.error ?? 'Không thể vào phòng.', 'error');
            return;
          }
          useGameStore.getState().setIdentity(res.playerId, res.sessionToken);
          useGameStore.getState().setGameState(res.state);
          window.history.replaceState({}, '', `/r/${res.roomId}`);
        }
      );
    },
    [socket]
  );

  const handleUpdateProfile = useCallback(
    (partial: { name?: string; colorId?: string; avatar?: string }) => {
      useGameStore.getState().setProfile(partial);
      if (useGameStore.getState().gameState) {
        socket.emit('room:updateProfile', partial, (res: { ok: boolean; error?: string }) => {
          if (res && !res.ok && res.error) {
            useGameStore.getState().showToast(res.error, 'error');
          }
        });
      }
    },
    [socket]
  );

  const handleReload = useCallback(
    (discardCardId?: string) => {
      const s = useGameStore.getState();
      if (s.actionLocked) return;
      s.setActionLocked(true);
      socket.emit('game:reload', { discardCardId }, (res: { ok: boolean; error?: string }) => {
        if (!res?.ok) {
          useGameStore.getState().setActionLocked(false);
          if (res?.error) {
            audio.play('error_004');
            useGameStore.getState().showToast(res.error, 'error');
          }
        }
      });
    },
    [socket]
  );

  const handleCapture = useCallback(
    (cardIds: string[], targetSlotIndex: number, approach?: Approach) => {
      const s = useGameStore.getState();
      if (s.actionLocked) return;
      s.setActionLocked(true);
      socket.emit(
        'game:capture',
        { cardIds, targetSlotIndex, approach },
        (res: { ok: boolean; error?: string }) => {
          if (!res?.ok) {
            useGameStore.getState().setActionLocked(false);
            if (res?.error) {
              audio.play('error_004');
              useGameStore.getState().showToast(res.error, 'error');
            }
          }
        }
      );
    },
    [socket]
  );

  const handleUseWatermelon = useCallback(() => {
    const s = useGameStore.getState();
    if (s.actionLocked) return;
    socket.emit('game:useWatermelon', (res: { ok: boolean; error?: string }) => {
      if (!res?.ok && res?.error) {
        useGameStore.getState().showToast(res.error, 'error');
      }
    });
  }, [socket]);

  const handleConfirmCapture = useCallback(() => {
    socket.emit('game:confirmCapture', (res: { ok: boolean; error?: string }) => {
      if (!res?.ok && res?.error) useGameStore.getState().showToast(res.error, 'error');
    });
  }, [socket]);

  // Global keyboard shortcuts (Space, Esc, M, N, S, F)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const key = e.key.toLowerCase();

      if (key === 'm') {
        e.preventDefault();
        tetBgm.toggleMute();
        return;
      }
      if (key === 'n') {
        e.preventDefault();
        tetBgm.shuffleNext();
        return;
      }
      if (key === 'f') {
        e.preventDefault();
        toggleFullscreen();
        return;
      }
      if (key === 's') {
        const gs = useGameStore.getState().gameState;
        if (gs && gs.phase !== 'lobby') {
          e.preventDefault();
          audio.play('cardSlide2');
          useGameStore.getState().toggleSortMode();
        }
        return;
      }
      if (key === 'escape') {
        const closed = useGameStore.getState().closeAllOverlays();
        if (!closed && useGameStore.getState().selectedCardIds.length > 0) {
          e.preventDefault();
          useGameStore.getState().clearSelection();
        }
        return;
      }
      if (e.code === 'Space') {
        const s = useGameStore.getState();
        const gs = s.gameState;
        if (!gs || gs.phase === 'lobby' || gs.phase === 'finished') return;
        e.preventDefault();

        if (gs.phase === 'capture_decision' && gs.activeCapture?.playerId === s.playerId) {
          handleConfirmCapture();
          return;
        }

        if (gs.phase === 'playing' && gs.currentTurnPlayerId === s.playerId && !s.actionLocked) {
          const me = gs.players.find((p) => p.id === s.playerId);
          if (!me?.hand) return;
          const handFull = me.handCount >= me.handLimit;

          if (s.selectedCardIds.length > 0 && s.selectedTargetSlot !== null) {
            const target = gs.landscape[s.selectedTargetSlot];
            const selected = me.hand.filter((c) => s.selectedCardIds.includes(c.id));
            if (target) {
              const best = getBestApproach(
                selected,
                target,
                me.gears,
                s.approachOverride ?? undefined
              );
              if (best) {
                handleCapture(s.selectedCardIds, s.selectedTargetSlot, best.approach);
                return;
              }
            }
          }

          if (handFull && s.selectedCardIds.length === 1) {
            handleReload(s.selectedCardIds[0]);
            return;
          }
          if (!handFull && s.selectedCardIds.length === 0) {
            handleReload();
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCapture, handleConfirmCapture, handleReload, toggleFullscreen]);

  const handleActionAck = useCallback((res: { ok?: boolean; error?: string }) => {
    if (res && !res.ok && res.error) {
      useGameStore.getState().showToast(res.error, 'error');
    }
  }, []);

  const inGame = Boolean(gameState && gameState.phase !== 'lobby');

  return (
    <div className="zoowood-table-bg relative flex h-dvh w-screen flex-col overflow-hidden">
      <TopUtilityBar
        roomId={gameState?.roomId}
        inGame={inGame}
        onToggleFullscreen={toggleFullscreen}
        isFullscreen={isFullscreen}
      />

      {!inGame ? (
        <HomeLobby
          urlRoomId={urlRoomId}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onUpdateProfile={handleUpdateProfile}
          onToggleReady={() => socket.emit('room:toggleReady', handleActionAck)}
          onStartGame={() => socket.emit('room:start', handleActionAck)}
        />
      ) : (
        <GameBoard
          onReload={handleReload}
          onCapture={handleCapture}
          onUseWatermelon={handleUseWatermelon}
          onSendEmote={(key) => socket.emit('emote:send', { emoteKey: key })}
        />
      )}

      {/* Modals & Drawers */}
      <CaptureOverlay
        onUsePumpkin={(indices) =>
          socket.emit('game:usePumpkin', { diceIndices: indices }, handleActionAck)
        }
        onUseNectar={() => socket.emit('game:useNectar', handleActionAck)}
        onUseCanoe={() => socket.emit('game:useCanoe', handleActionAck)}
        onConfirm={handleConfirmCapture}
        onFailDiscard={(cardId) =>
          socket.emit('game:failDiscard', { cardId }, handleActionAck)
        }
      />
      <EventBannerModal
        onSubmitChoice={(cardId) =>
          socket.emit('game:eventChoice', { cardId }, handleActionAck)
        }
      />
      <GameOverModal onRematch={() => socket.emit('room:rematch', handleActionAck)} />
      <RulesModal />
      <EmoteChatDrawer
        onSendChat={(text) => socket.emit('chat:send', { text })}
        onSendEmote={(key) => socket.emit('emote:send', { emoteKey: key })}
      />

      {/* Toast */}
      {toast && (
        <div
          className={`animate-zw-pop fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-2xl border-2 px-4 py-2 text-xs font-extrabold shadow-card-lift ${
            toast.tone === 'error'
              ? 'border-rose-400 bg-rose-600 text-white'
              : toast.tone === 'success'
              ? 'border-emerald-400 bg-emerald-600 text-white'
              : 'border-wood-300 bg-wood-900 text-white'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* PixelFX 2D Canvas Overlay (DPR <= 1.25, auto-sleep rAF) */}
      <PixelFxOverlay />

      {/* Current player indicator for assistive context */}
      <span className="sr-only">{playerId ?? ''}</span>
    </div>
  );
}
export default App;
