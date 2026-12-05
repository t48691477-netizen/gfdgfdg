import express from 'express';
import http from 'http';
import path from 'path';
import {fileURLToPath} from 'url';
import {WebSocket, WebSocketServer} from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// 50 Hz server tick (20 ms) keeps network state updates at 50 FPS
const TICK_MS = 20;
const HEARTBEAT_MS = 15000;
const STALE_CLIENT_MS = 30000;
const MAX_PAYLOAD_BYTES = 8192;

interface PlayerState {
  id: string;
  room: string;
  nick: string;
  skin: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  rot: number;
  hp: number;
  maxHp: number;
  weapon: string | null;
  dead: boolean;
  kills: number;
  deaths: number;
  score: number;
  lastHitBy: string | null;
  lastHitNick: string | null;
  lastHitWeapon: string | null;
  lastHitAt: number;
  lastEmoteAt: number;
  lastActionAt: number;
  dirty: boolean;
  lastUpdateAt: number;
  lastPingAt: number;
  ws: WebSocket;
}

interface ProfileData {
  nickname: string;
  passHash?: string;
  save?: Record<string, unknown>;
  customMaps?: unknown[];
  createdAt?: string;
  updatedAt: string;
}

const MAX_ROOMS = 200;
const MAX_PLAYERS_PER_ROOM = 32;
const MAX_PROFILES = 5000;
const VALID_WEAPONS = new Set([
  'bat',
  'knife',
  'axe',
  'sword',
  'spear',
  'pick',
  'hammer',
  'gun',
  'bow',
  'boom',
  'staff',
  'dyn',
  'disc',
  'fist',
]);
const VALID_EMOTES = new Set(['gg', 'ez', 'help', 'wow', 'rush', 'parry']);

const rooms = new Map<string, Map<string, PlayerState>>();
const roomForceBroadcast = new Set<string>();
const profiles = new Map<string, ProfileData>();

function sanitizeRoom(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  const cleaned = s.replace(/[^A-Z0-9_-]/g, '').slice(0, 16);
  return cleaned || 'ARENA1';
}

function sanitizeNick(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.trim().replace(/[\r\n\t<>]/g, '').replace(/\s+/g, ' ').slice(0, 16);
  return cleaned || fallback;
}

function sanitizeSkin(raw: unknown): string {
  if (typeof raw !== 'string') return 'cube';
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20);
  return cleaned || 'cube';
}

function sanitizeWeapon(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 16);
  if (!cleaned) return null;
  return VALID_WEAPONS.has(cleaned) ? cleaned : null;
}

function sanitizeEmote(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase();
  return VALID_EMOTES.has(cleaned) ? cleaned : null;
}

function sanitizeColor(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  return /^#[0-9a-fA-F]{3,6}$/.test(trimmed) ? trimmed : undefined;
}

function clampFinite(raw: unknown, min: number, max: number, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  if (raw < min) return min;
  if (raw > max) return max;
  return Math.round(raw * 1000) / 1000;
}

function serializePlayer(p: PlayerState): Record<string, unknown> {
  return {
    id: p.id,
    nick: p.nick,
    skin: p.skin,
    x: p.x,
    y: p.y,
    z: p.z,
    vx: p.vx,
    vz: p.vz,
    rot: p.rot,
    hp: p.hp,
    maxHp: p.maxHp,
    weapon: p.weapon,
    dead: p.dead,
    kills: p.kills,
    deaths: p.deaths,
    score: p.score,
  };
}

function recordPlayerDeath(
  roomMap: Map<string, PlayerState>,
  victim: PlayerState,
  explicitKillerId: unknown,
  explicitWeapon: unknown,
  ts: number,
): void {
  victim.deaths += 1;
  let killerId: string | null =
    typeof explicitKillerId === 'string' && explicitKillerId !== victim.id
      ? explicitKillerId.slice(0, 40)
      : null;
  let killerNick: string | null = null;
  let weapon = sanitizeWeapon(explicitWeapon);

  if (!killerId && victim.lastHitBy && victim.lastHitBy !== victim.id && ts - victim.lastHitAt <= 9000) {
    killerId = victim.lastHitBy;
    killerNick = victim.lastHitNick;
    if (!weapon) weapon = victim.lastHitWeapon;
  }

  if (killerId) {
    const killer = roomMap.get(killerId);
    if (killer && killer.id !== victim.id) {
      killer.kills += 1;
      killer.score += 100;
      killer.dirty = true;
      killerNick = killer.nick;
      if (!weapon) weapon = killer.weapon;
    }
  }

  victim.lastHitBy = null;
  victim.lastHitNick = null;
  victim.lastHitWeapon = null;
  victim.lastHitAt = 0;

  const killFeedMsg = JSON.stringify({
    type: 'kill_feed',
    killerId,
    killerNick,
    victimId: victim.id,
    victimNick: victim.nick,
    weapon: weapon || 'fist',
    t: ts,
  });
  for (const peer of roomMap.values()) {
    if (peer.ws.readyState === WebSocket.OPEN && peer.ws.bufferedAmount < 65536) {
      peer.ws.send(killFeedMsg);
    }
  }
  roomForceBroadcast.add(victim.room);
}

function removeFromRoom(session: PlayerState): void {
  const roomMap = rooms.get(session.room);
  if (!roomMap) return;
  if (!roomMap.delete(session.id)) return;
  const leaveMsg = JSON.stringify({type: 'player_left', id: session.id});
  for (const peer of roomMap.values()) {
    if (peer.ws.readyState === WebSocket.OPEN) {
      peer.ws.send(leaveMsg);
    }
  }
  if (roomMap.size === 0) {
    rooms.delete(session.room);
    roomForceBroadcast.delete(session.room);
  }
}

function joinRoom(session: PlayerState, nextRoom: string): void {
  if (session.room && session.room !== nextRoom) {
    removeFromRoom(session);
  }
  session.room = nextRoom;
  let roomMap = rooms.get(nextRoom);
  if (!roomMap) {
    if (rooms.size >= MAX_ROOMS) {
      if (session.ws.readyState === WebSocket.OPEN) {
        session.ws.close(1013, 'Server rooms full');
      }
      return;
    }
    roomMap = new Map<string, PlayerState>();
    rooms.set(nextRoom, roomMap);
  }
  if (!roomMap.has(session.id) && roomMap.size >= MAX_PLAYERS_PER_ROOM) {
    if (session.ws.readyState === WebSocket.OPEN) {
      session.ws.close(1013, 'Room full');
    }
    return;
  }
  const existing = roomMap.get(session.id);
  if (existing !== session) {
    roomMap.set(session.id, session);
  }

  // Send immediate snapshot of existing peers to the joining client
  const snapshotPlayers: Array<Record<string, unknown>> = [];
  for (const peer of roomMap.values()) {
    if (peer.id === session.id) continue;
    snapshotPlayers.push(serializePlayer(peer));
  }
  if (session.ws.readyState === WebSocket.OPEN) {
    session.ws.send(JSON.stringify({type: 'world_state', t: Date.now(), players: snapshotPlayers}));
  }

  // Notify peers immediately
  const joinedMsg = JSON.stringify({
    type: 'player_joined',
    ...serializePlayer(session),
  });
  for (const peer of roomMap.values()) {
    if (peer.id !== session.id && peer.ws.readyState === WebSocket.OPEN) {
      peer.ws.send(joinedMsg);
    }
  }
  roomForceBroadcast.add(nextRoom);
}

function broadcastRoomTick(): void {
  const now = Date.now();
  for (const [roomName, roomMap] of rooms) {
    if (roomMap.size === 0) continue;

    let anyDirty = roomForceBroadcast.delete(roomName);
    for (const p of roomMap.values()) {
      if (p.dirty) {
        anyDirty = true;
        break;
      }
    }
    if (!anyDirty) continue;

    const playersList: Array<Record<string, unknown>> = [];
    for (const p of roomMap.values()) {
      p.dirty = false;
      playersList.push(serializePlayer(p));
    }

    const payload = JSON.stringify({
      type: 'world_state',
      t: now,
      players: playersList,
    });

    for (const peer of roomMap.values()) {
      if (peer.ws.readyState === WebSocket.OPEN && peer.ws.bufferedAmount < 65536) {
        peer.ws.send(payload);
      }
    }
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({limit: '512kb'}));

  app.get('/api/health', (_req, res) => {
    res.json({ok: true, rooms: rooms.size, tickHz: Math.round(1000 / TICK_MS)});
  });

  app.post('/api/profile/sync', (req, res) => {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      res.status(400).json({error: 'Invalid payload'});
      return;
    }
    const nick = sanitizeNick(body.nickname, '');
    if (nick.length < 2) {
      res.status(400).json({error: 'Invalid nickname'});
      return;
    }
    const key = nick.toLowerCase();
    const prev = profiles.get(key);
    if (!prev && profiles.size >= MAX_PROFILES) {
      res.status(429).json({error: 'Profile limit reached'});
      return;
    }
    const incomingPass = typeof body.passHash === 'string' ? body.passHash.slice(0, 64) : undefined;
    if (prev?.passHash && incomingPass !== prev.passHash) {
      res.status(403).json({error: 'Profile verification failed'});
      return;
    }
    const next: ProfileData = {
      nickname: nick,
      passHash: incomingPass || prev?.passHash,
      save: body.save && typeof body.save === 'object' && !Array.isArray(body.save) ? body.save : prev?.save,
      customMaps: Array.isArray(body.customMaps) ? body.customMaps.slice(0, 40) : prev?.customMaps,
      createdAt: prev?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    profiles.set(key, next);
    res.json({
      ok: true,
      profile: {
        nickname: next.nickname,
        save: next.save,
        customMaps: next.customMaps,
        createdAt: next.createdAt,
        updatedAt: next.updatedAt,
      },
    });
  });

  const httpServer = http.createServer(app);
  httpServer.on('connection', (socket) => {
    socket.setNoDelay(true);
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : true,
        ws: {server: httpServer},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const wss = new WebSocketServer({
    noServer: true,
    perMessageDeflate: false,
    maxPayload: MAX_PAYLOAD_BYTES,
  });

  httpServer.on('upgrade', (request, socket, head) => {
    const urlPath = (request.url || '/').split('?')[0];
    const wsProto = String(request.headers['sec-websocket-protocol'] || '');
    if (wsProto.includes('vite-hmr') || wsProto.includes('vite-ping')) {
      return;
    }
    if (urlPath !== '/ws' && urlPath !== '/') {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  });

  let nextSeq = 1;

  wss.on('connection', (ws, request) => {
    const reqUrl = new URL(request.url || '/', 'http://localhost');
    const initialRoom = sanitizeRoom(reqUrl.searchParams.get('room'));
    const clientId = 'u_' + (nextSeq++).toString(36) + '_' + Math.random().toString(36).slice(2, 6);
    const now = Date.now();

    const session: PlayerState = {
      id: clientId,
      room: initialRoom,
      nick: 'Игрок_' + clientId.slice(2, 5),
      skin: 'cube',
      x: 0,
      y: 0.5,
      z: 0,
      vx: 0,
      vz: 0,
      rot: 0,
      hp: 100,
      maxHp: 100,
      weapon: null,
      dead: false,
      kills: 0,
      deaths: 0,
      score: 0,
      lastHitBy: null,
      lastHitNick: null,
      lastHitWeapon: null,
      lastHitAt: 0,
      lastEmoteAt: 0,
      lastActionAt: 0,
      dirty: false,
      lastUpdateAt: now,
      lastPingAt: now,
      ws,
    };

    ws.send(JSON.stringify({type: 'init', id: clientId, tickHz: Math.round(1000 / TICK_MS)}));
    joinRoom(session, initialRoom);

    ws.on('pong', () => {
      session.lastPingAt = Date.now();
    });

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object') return;

      const t = msg.type;
      const ts = Date.now();
      session.lastPingAt = ts;

      if (t === 'join' || t === 'hello') {
        const targetRoom = sanitizeRoom(msg.room || session.room);
        session.nick = sanitizeNick(msg.nick, session.nick);
        session.skin = sanitizeSkin(msg.skin);
        if (typeof msg.x === 'number') session.x = clampFinite(msg.x, -64, 64, session.x);
        if (typeof msg.y === 'number') session.y = clampFinite(msg.y, -4, 16, session.y);
        if (typeof msg.z === 'number') session.z = clampFinite(msg.z, -64, 64, session.z);
        if (typeof msg.hp === 'number') session.hp = clampFinite(msg.hp, 0, 1000, session.hp);
        if (typeof msg.maxHp === 'number') session.maxHp = clampFinite(msg.maxHp, 1, 1000, session.maxHp);
        if (typeof msg.dead === 'boolean') session.dead = msg.dead;
        if (msg.weapon !== undefined) session.weapon = sanitizeWeapon(msg.weapon);
        joinRoom(session, targetRoom);
        return;
      }

      if (t === 'move' || t === 'state') {
        const wasDead = session.dead;
        const dt = Math.max(0.008, (ts - session.lastUpdateAt) / 1000);
        const nx = clampFinite(msg.x, -64, 64, session.x);
        const ny = clampFinite(msg.y, -4, 16, session.y);
        const nz = clampFinite(msg.z, -64, 64, session.z);
        const nRot = clampFinite(
          typeof msg.rot === 'number' ? msg.rot : msg.heading,
          -100,
          100,
          session.rot,
        );

        if (typeof msg.vx === 'number' && typeof msg.vz === 'number') {
          session.vx = clampFinite(msg.vx, -40, 40, 0);
          session.vz = clampFinite(msg.vz, -40, 40, 0);
        } else if (dt < 0.35) {
          session.vx = clampFinite((nx - session.x) / dt, -40, 40, 0);
          session.vz = clampFinite((nz - session.z) / dt, -40, 40, 0);
        } else {
          session.vx = 0;
          session.vz = 0;
        }

        session.x = nx;
        session.y = ny;
        session.z = nz;
        session.rot = nRot;
        session.nick = sanitizeNick(msg.nick, session.nick);
        session.skin = sanitizeSkin(msg.skin ?? session.skin);
        if (typeof msg.hp === 'number') session.hp = clampFinite(msg.hp, 0, 1000, session.hp);
        if (typeof msg.maxHp === 'number') session.maxHp = clampFinite(msg.maxHp, 1, 1000, session.maxHp);
        if (msg.weapon !== undefined) {
          session.weapon = sanitizeWeapon(msg.weapon);
        }
        if (typeof msg.dead === 'boolean') session.dead = msg.dead;
        session.lastUpdateAt = ts;
        session.dirty = true;

        if (!wasDead && session.dead) {
          const roomMap = rooms.get(session.room);
          if (roomMap) {
            recordPlayerDeath(roomMap, session, msg.killerId, msg.killWeapon, ts);
          }
        }
        return;
      }

      if (t === 'respawn') {
        session.dead = false;
        session.hp = session.maxHp;
        session.lastHitBy = null;
        session.lastHitNick = null;
        session.lastHitWeapon = null;
        session.lastHitAt = 0;
        if (typeof msg.x === 'number') session.x = clampFinite(msg.x, -64, 64, session.x);
        if (typeof msg.y === 'number') session.y = clampFinite(msg.y, -4, 16, 0.5);
        if (typeof msg.z === 'number') session.z = clampFinite(msg.z, -64, 64, session.z);
        if (typeof msg.rot === 'number') session.rot = clampFinite(msg.rot, -100, 100, session.rot);
        session.vx = 0;
        session.vz = 0;
        session.dirty = true;
        roomForceBroadcast.add(session.room);
        return;
      }

      if (t === 'emote') {
        if (ts - session.lastEmoteAt < 500) return;
        const emote = sanitizeEmote(msg.emote);
        if (!emote) return;
        session.lastEmoteAt = ts;
        const roomMap = rooms.get(session.room);
        if (!roomMap) return;
        const out = JSON.stringify({
          type: 'emote',
          id: session.id,
          nick: session.nick,
          emote,
          t: ts,
        });
        for (const peer of roomMap.values()) {
          if (peer.id !== session.id && peer.ws.readyState === WebSocket.OPEN) {
            peer.ws.send(out);
          }
        }
        return;
      }

      if (t === 'action' || t === 'shot' || t === 'hit') {
        if (ts - session.lastActionAt < 40) return;
        session.lastActionAt = ts;
        const roomMap = rooms.get(session.room);
        if (!roomMap) return;
        const relay: Record<string, unknown> = {
          type: t,
          id: session.id,
          sender: session.id,
          nick: session.nick,
        };
        if (t === 'action') {
          relay.action = typeof msg.action === 'string' ? msg.action.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) : 'hit';
        } else if (t === 'shot') {
          relay.x = clampFinite(msg.x, -64, 64, session.x);
          relay.z = clampFinite(msg.z, -64, 64, session.z);
          relay.dx = clampFinite(msg.dx, -2, 2, 0);
          relay.dz = clampFinite(msg.dz, -2, 2, 1);
          relay.sp = clampFinite(msg.sp, 1, 60, 20);
          relay.dmg = clampFinite(msg.dmg, 1, 200, 15);
          relay.range = clampFinite(msg.range, 1, 60, 14);
          const wk = sanitizeWeapon(msg.key);
          if (wk) relay.key = wk;
          const col = sanitizeColor(msg.col);
          if (col) relay.col = col;
        } else if (t === 'hit') {
          const targetId = typeof msg.targetId === 'string' ? msg.targetId.slice(0, 40) : '';
          const dmg = clampFinite(msg.dmg, 1, 200, 15);
          const weapon = sanitizeWeapon(msg.weapon) || session.weapon;
          relay.targetId = targetId;
          relay.dmg = dmg;
          if (weapon) relay.weapon = weapon;
          const target = roomMap.get(targetId);
          if (target && target.id !== session.id && !target.dead) {
            target.lastHitBy = session.id;
            target.lastHitNick = session.nick;
            target.lastHitWeapon = weapon;
            target.lastHitAt = ts;
          }
        }
        const out = JSON.stringify(relay);
        for (const peer of roomMap.values()) {
          if (peer.id !== session.id && peer.ws.readyState === WebSocket.OPEN) {
            peer.ws.send(out);
          }
        }
        return;
      }

      if (t === 'bye') {
        removeFromRoom(session);
      }
    });

    ws.on('close', () => {
      removeFromRoom(session);
    });
    ws.on('error', () => {
      removeFromRoom(session);
    });
  });

  const tickTimer = setInterval(broadcastRoomTick, TICK_MS);
  const pingTimer = setInterval(() => {
    const now = Date.now();
    for (const roomMap of rooms.values()) {
      for (const session of roomMap.values()) {
        if (now - session.lastPingAt > STALE_CLIENT_MS) {
          try {
            session.ws.terminate();
          } catch {
            // ignore
          }
          removeFromRoom(session);
          continue;
        }
        if (session.ws.readyState === WebSocket.OPEN) {
          try {
            session.ws.ping();
          } catch {
            // ignore
          }
        }
      }
    }
  }, HEARTBEAT_MS);

  httpServer.on('close', () => {
    clearInterval(tickTimer);
    clearInterval(pingTimer);
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Arena server listening on http://0.0.0.0:${PORT} (${Math.round(1000 / TICK_MS)} Hz WS ticks)`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
