'use strict';

require('dotenv').config();

const https       = require('https');
const http        = require('http');
const fs          = require('fs');
const path        = require('path');
const express     = require('express');
const helmet      = require('helmet');
const cors        = require('cors');
const cookieParser = require('cookie-parser');
const rateLimit   = require('express-rate-limit');
const { WebSocketServer } = require('ws');

const authRoutes  = require('./routes/auth');
const apiRoutes   = require('./routes/api');
const { verifyWsToken } = require('./auth');
const sm          = require('./sessionManager');

const PORT     = parseInt(process.env.PORT || '3000', 10);
const HOST     = process.env.HOST || '0.0.0.0';
const TLS_CERT = process.env.TLS_CERT || path.join(__dirname, '../certs/cert.pem');
const TLS_KEY  = process.env.TLS_KEY  || path.join(__dirname, '../certs/key.pem');

const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '')
  .split(',').map(s => s.trim()).filter(Boolean);

// ── Express app ──────────────────────────────────────────────────────────────
const app = express();

app.set('trust proxy', 1);

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc:  ["'self'"],
      scriptSrc:   ["'self'", "'unsafe-inline'"],   // needed by Vite in dev
      styleSrc:    ["'self'", "'unsafe-inline'"],
      connectSrc:  ["'self'", 'wss:', 'ws:'],
      imgSrc:      ["'self'", 'data:'],
      fontSrc:     ["'self'", 'data:'],
    },
  },
}));

const corsOptions = {
  origin(origin, cb) {
    // Allow same-origin (no origin header) and explicitly whitelisted origins
    if (!origin || ALLOWED_ORIGINS.length === 0 || ALLOWED_ORIGINS.includes(origin)) {
      cb(null, true);
    } else {
      cb(new Error('CORS: origin not allowed'));
    }
  },
  credentials: true,
};
app.use(cors(corsOptions));
app.use(cookieParser());
app.use(express.json({ limit: '64kb' }));

// General rate limiter
app.use('/api/', rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000', 10),
  max: parseInt(process.env.RATE_LIMIT_MAX || '60', 10),
  standardHeaders: true,
  legacyHeaders: false,
}));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api', apiRoutes);

// Health check (unauthed — useful for load-balancer / uptime monitors)
app.get('/healthz', (_req, res) => res.json({ status: 'ok', ts: Date.now() }));

// Serve the built React frontend
const STATIC_DIR = path.join(__dirname, '../client/dist');
if (fs.existsSync(STATIC_DIR)) {
  app.use(express.static(STATIC_DIR, { maxAge: '1d', index: false }));
  // SPA fallback
  app.get('*', (_req, res) => res.sendFile(path.join(STATIC_DIR, 'index.html')));
} else {
  app.get('/', (_req, res) => res.json({ message: 'API running. Build the frontend with: npm run build' }));
}

// ── HTTPS / HTTP server ───────────────────────────────────────────────────────
let server;
if (fs.existsSync(TLS_CERT) && fs.existsSync(TLS_KEY)) {
  const tlsOptions = {
    cert: fs.readFileSync(TLS_CERT),
    key:  fs.readFileSync(TLS_KEY),
    minVersion: 'TLSv1.2',
  };
  server = https.createServer(tlsOptions, app);
  console.log('[server] HTTPS enabled');
} else {
  console.warn('[server] TLS cert/key not found — starting HTTP (not secure for production!)');
  console.warn(`[server] Generate certs with: npm run setup`);
  server = http.createServer(app);
}

// ── WebSocket server ──────────────────────────────────────────────────────────
const wss = new WebSocketServer({ noServer: true });

server.on('upgrade', (req, socket, head) => {
  // Authenticate via cookie on upgrade
  const user = verifyWsToken(req.headers.cookie);
  if (!user) {
    socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
    socket.destroy();
    return;
  }

  wss.handleUpgrade(req, socket, head, ws => {
    ws._user = user;
    wss.emit('connection', ws, req);
  });
});

wss.on('connection', (ws, req) => {
  const url    = new URL(req.url, 'https://localhost');
  const sessId = url.searchParams.get('sessionId');
  const user   = ws._user;

  if (!sessId) {
    ws.send(JSON.stringify({ type: 'error', message: 'sessionId required' }));
    ws.close();
    return;
  }

  const session = sm.getSession(sessId);
  if (!session) {
    ws.send(JSON.stringify({ type: 'error', message: 'Session not found' }));
    ws.close();
    return;
  }

  // Authorisation: user must own the session (or be admin)
  if (session.username !== user.sub && user.role !== 'admin') {
    ws.send(JSON.stringify({ type: 'error', message: 'Forbidden' }));
    ws.close();
    return;
  }

  session.attachWs(ws);
  ws.send(JSON.stringify({ type: 'connected', sessionId: sessId }));

  ws.on('message', raw => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }

    switch (msg.type) {
      case 'input':
        if (typeof msg.data === 'string') session.write(msg.data);
        break;
      case 'resize':
        if (msg.cols && msg.rows) session.resize(Number(msg.cols), Number(msg.rows));
        break;
      case 'ping':
        ws.send(JSON.stringify({ type: 'pong' }));
        break;
      default:
        break;
    }
  });

  ws.on('close', () => session.detachWs());
  ws.on('error', err => console.error(`[ws] error for session ${sessId}:`, err.message));
});

// ── Start ─────────────────────────────────────────────────────────────────────
server.listen(PORT, HOST, () => {
  const proto = server instanceof https.Server ? 'https' : 'http';
  console.log(`[server] Listening on ${proto}://${HOST}:${PORT}`);
});

// Graceful shutdown
process.on('SIGTERM', shutdown);
process.on('SIGINT',  shutdown);
function shutdown() {
  console.log('[server] Shutting down…');
  sm.getAllSessions().forEach(s => s.destroy('server shutdown'));
  server.close(() => process.exit(0));
}
