import { io, type Socket } from 'socket.io-client';

const SESSION_KEY = 'zoowood_session_id';
const NAME_KEY = 'zoowood_player_name';
const AVATAR_KEY = 'zoowood_avatar_id';

export function getSessionId(): string {
  try {
    let id = localStorage.getItem(SESSION_KEY);
    if (!id) {
      id = `zw_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
      localStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return `zw_mem_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function getSavedName(): string {
  try {
    return localStorage.getItem(NAME_KEY) || '';
  } catch {
    return '';
  }
}

export function saveName(name: string): void {
  try {
    localStorage.setItem(NAME_KEY, name.trim().slice(0, 20));
  } catch {
    // ignore
  }
}

export function getSavedAvatarId(): string {
  try {
    return localStorage.getItem(AVATAR_KEY) || 'female-a';
  } catch {
    return 'female-a';
  }
}

export function saveAvatarId(avatarId: string): void {
  try {
    localStorage.setItem(AVATAR_KEY, avatarId);
  } catch {
    // ignore
  }
}

let socketInstance: Socket | null = null;

export function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io({
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 600,
      reconnectionAttempts: 12,
    });
  }
  return socketInstance;
}
