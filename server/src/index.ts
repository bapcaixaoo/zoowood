import express from 'express';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { RoomManager } from './RoomManager.js';
import { registerSocketHandlers } from './socketHandlers.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3001);

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin: true, credentials: true },
  pingInterval: 25_000,
  pingTimeout: 20_000,
});

const rooms = new RoomManager(io);
registerSocketHandlers(io, rooms);

app.get('/health', (_req, res) => {
  res.json({ ok: true, rooms: rooms.getRoomCount(), uptime: Math.round(process.uptime()) });
});

const clientDist = path.resolve(__dirname, '../../client/dist');
if (existsSync(clientDist)) {
  app.use(express.static(clientDist, { maxAge: '1h' }));
  app.get('*', (req, res) => {
    if (req.path.startsWith('/socket.io')) return res.status(404).end();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`[zoowood] server listening on :${PORT}`);
});

process.on('SIGTERM', () => {
  rooms.destroy();
  httpServer.close(() => process.exit(0));
});
