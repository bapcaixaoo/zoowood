import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server } from 'socket.io';
import { RoomManager } from './RoomManager.js';
import { registerSocketHandlers } from './socketHandlers.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3001;
const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: process.env.CORS_ORIGIN || '*',
    methods: ['GET', 'POST'],
  },
  pingInterval: 25_000,
  pingTimeout: 20_000,
  transports: ['websocket', 'polling'],
});

const roomManager = new RoomManager(io);
registerSocketHandlers(io, roomManager);

app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    rooms: roomManager.getRoomCount(),
    uptimeSec: Math.round(process.uptime()),
  });
});

// Serve built client static files
const clientDist = path.resolve(__dirname, '../../client/dist');
app.use(
  '/assets',
  express.static(path.join(clientDist, 'assets'), {
    maxAge: '7d',
    immutable: false,
  })
);
app.use(express.static(clientDist, { maxAge: '1h' }));

// SPA fallback for /r/:roomId deep links
app.get('*', (_req, res) => {
  res.sendFile(path.join(clientDist, 'index.html'));
});

server.listen(PORT, () => {
  console.log(`[Zoowood] Server listening on port ${PORT}`);
});

process.on('SIGTERM', () => {
  roomManager.stop();
  server.close(() => process.exit(0));
});
