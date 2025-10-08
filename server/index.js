import express from 'express';
import http from 'http';
import helmet from 'helmet';
import { Server } from 'socket.io';
import dotenv from 'dotenv';
import { v4 as uuidv4 } from 'uuid';

dotenv.config();

const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT || 4000;
const rawOrigins = process.env.CORS_ORIGINS || 'http://localhost:5173';
const allowedOrigins = rawOrigins.split(',').map((origin) => origin.trim());

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(express.json());

function parseEnvJSON(value, fallback) {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch (err) {
    return fallback;
  }
}

function collectIceServers() {
  const stunUrls = parseEnvJSON(process.env.STUN_URLS, ['stun:stun.l.google.com:19302']);
  const iceServers = [];
  if (Array.isArray(stunUrls)) {
    stunUrls.forEach((url) => {
      iceServers.push({ urls: url });
    });
  }
  if (process.env.TURN_URL && process.env.TURN_USERNAME && process.env.TURN_PASSWORD) {
    iceServers.push({
      urls: process.env.TURN_URL,
      username: process.env.TURN_USERNAME,
      credential: process.env.TURN_PASSWORD,
    });
  }
  return iceServers;
}

app.get('/ice', (_req, res) => {
  res.json({ iceServers: collectIceServers() });
});

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    credentials: true,
  },
});

const rooms = new Map(); // roomId -> { users: Set<socketId>, history: [] }
const socketRooms = new Map(); // socketId -> Set<roomId>
const queue = []; // waiting socketIds for 1x1 matching

function ensureRoom(roomId) {
  if (!rooms.has(roomId)) {
    rooms.set(roomId, { users: new Set(), history: [] });
  }
  return rooms.get(roomId);
}

function removeFromQueues(socketId) {
  const idx = queue.indexOf(socketId);
  if (idx !== -1) {
    queue.splice(idx, 1);
  }
}

function broadcastPresence(roomId) {
  const room = rooms.get(roomId);
  if (!room) return;
  io.to(roomId).emit('room:presence', {
    roomId,
    count: room.users.size,
    users: Array.from(room.users),
  });
}

function pruneRoom(roomId) {
  const room = rooms.get(roomId);
  if (!room) return;
  if (room.users.size === 0) {
    rooms.delete(roomId);
  }
}

function tokenBucket({ capacity = 8, refillPerSec = 2 } = {}) {
  const tokens = new Map();
  const lastRefill = new Map();

  function check(id) {
    const now = Date.now();
    const last = lastRefill.get(id) ?? now;
    const available = tokens.get(id) ?? capacity;
    const elapsed = (now - last) / 1000;
    const refilled = Math.min(capacity, available + elapsed * refillPerSec);
    tokens.set(id, refilled);
    lastRefill.set(id, now);
    if (refilled < 1) {
      return false;
    }
    tokens.set(id, refilled - 1);
    return true;
  }

  return { check };
}

const messageRateLimiter = tokenBucket({ capacity: 8, refillPerSec: 2 });

io.on('connection', (socket) => {
  socketRooms.set(socket.id, new Set());

  socket.on('room:join', ({ roomId }) => {
    if (!roomId || typeof roomId !== 'string') return;
    const roomName = roomId.trim().slice(0, 64) || 'lobby';
    const room = ensureRoom(roomName);
    room.users.add(socket.id);
    socket.join(roomName);
    socketRooms.get(socket.id).add(roomName);
    broadcastPresence(roomName);
    const historySlice = room.history.slice(-50);
    socket.emit('room:history', { roomId: roomName, history: historySlice });
  });

  socket.on('room:leave', ({ roomId }) => {
    if (!roomId || typeof roomId !== 'string') return;
    const roomName = roomId.trim();
    const room = rooms.get(roomName);
    if (!room) return;
    room.users.delete(socket.id);
    socket.leave(roomName);
    socketRooms.get(socket.id)?.delete(roomName);
    broadcastPresence(roomName);
    pruneRoom(roomName);
  });

  socket.on('msg:send', ({ roomId, text }) => {
    if (!roomId || typeof roomId !== 'string') return;
    if (typeof text !== 'string') return;
    if (!messageRateLimiter.check(socket.id)) {
      socket.emit('msg:rate', { roomId });
      return;
    }
    const room = rooms.get(roomId);
    if (!room || !room.users.has(socket.id)) return;
    const trimmed = text.slice(0, 2000);
    const message = {
      id: uuidv4(),
      roomId,
      text: trimmed,
      author: socket.id,
      timestamp: Date.now(),
    };
    room.history.push(message);
    if (room.history.length > 200) {
      room.history.splice(0, room.history.length - 200);
    }
    io.to(roomId).emit('msg:new', message);
  });

  socket.on('match:find', () => {
    if (queue.includes(socket.id)) return;
    if (queue.length > 0) {
      const partnerId = queue.shift();
      if (io.sockets.sockets.get(partnerId)) {
        const roomId = `dm-${uuidv4()}`;
        [partnerId, socket.id].forEach((sid) => {
          const room = ensureRoom(roomId);
          room.users.add(sid);
          io.sockets.sockets.get(sid)?.join(roomId);
          socketRooms.get(sid)?.add(roomId);
        });
        broadcastPresence(roomId);
        io.to(partnerId).emit('match:paired', { roomId });
        socket.emit('match:paired', { roomId });
      }
    } else {
      queue.push(socket.id);
      socket.emit('match:waiting');
    }
  });

  socket.on('match:cancel', () => {
    removeFromQueues(socket.id);
    socket.emit('match:cancelled');
  });

  socket.on('voice:signal', ({ roomId, to, data }) => {
    if (!roomId || typeof roomId !== 'string') return;
    if (!data) return;
    const room = rooms.get(roomId);
    if (!room || !room.users.has(socket.id)) return;
    const payload = { from: socket.id, roomId, data };
    if (to) {
      io.to(to).emit('voice:signal', payload);
    } else {
      socket.to(roomId).emit('voice:signal', payload);
    }
  });

  socket.on('disconnect', () => {
    removeFromQueues(socket.id);
    const joinedRooms = socketRooms.get(socket.id) || new Set();
    joinedRooms.forEach((roomId) => {
      const room = rooms.get(roomId);
      if (!room) return;
      room.users.delete(socket.id);
      broadcastPresence(roomId);
      pruneRoom(roomId);
    });
    socketRooms.delete(socket.id);
  });
});

server.listen(PORT, () => {
  console.log(`✅ MeetUp server: http://localhost:${PORT}`);
});
