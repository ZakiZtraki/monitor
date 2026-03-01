'use strict';

const pty  = require('node-pty');
const { v4: uuidv4 } = require('uuid');
const EventEmitter = require('events');

const CLAUDE_BIN            = process.env.CLAUDE_BIN || 'claude';
const MAX_SESSIONS_PER_USER = parseInt(process.env.MAX_SESSIONS_PER_USER || '3', 10);
const IDLE_TIMEOUT_MS       = parseInt(process.env.SESSION_IDLE_TIMEOUT || '1800000', 10);

class Session extends EventEmitter {
  constructor({ id, username, cols = 80, rows = 24 }) {
    super();
    this.id       = id;
    this.username = username;
    this.cols     = cols;
    this.rows     = rows;
    this.startedAt = new Date().toISOString();
    this.lastActivity = Date.now();
    this.closed   = false;
    this._ws      = null; // currently attached WebSocket

    this._pty = pty.spawn(CLAUDE_BIN, [], {
      name: 'xterm-256color',
      cols,
      rows,
      cwd: process.env.HOME || '/tmp',
      env: {
        ...process.env,
        TERM: 'xterm-256color',
        COLORTERM: 'truecolor',
        LANG: 'en_US.UTF-8',
      },
    });

    this._pty.onData(data => {
      this.lastActivity = Date.now();
      this.emit('data', data);
      if (this._ws && this._ws.readyState === 1 /* OPEN */) {
        this._ws.send(JSON.stringify({ type: 'output', data }));
      }
    });

    this._pty.onExit(({ exitCode }) => {
      this.closed = true;
      this.emit('exit', exitCode);
      if (this._ws && this._ws.readyState === 1) {
        this._ws.send(JSON.stringify({ type: 'session-exit', code: exitCode }));
      }
    });

    // Idle cleanup
    this._idleTimer = setInterval(() => {
      if (Date.now() - this.lastActivity > IDLE_TIMEOUT_MS) {
        this.destroy('idle timeout');
      }
    }, 60_000);
  }

  attachWs(ws) {
    this._ws = ws;
  }

  detachWs() {
    this._ws = null;
  }

  write(data) {
    if (this.closed) return;
    this.lastActivity = Date.now();
    this._pty.write(data);
  }

  resize(cols, rows) {
    if (this.closed) return;
    this.cols = cols;
    this.rows = rows;
    this._pty.resize(cols, rows);
  }

  destroy(reason = 'destroyed') {
    if (this.closed) return;
    this.closed = true;
    clearInterval(this._idleTimer);
    try { this._pty.kill(); } catch {}
    this.emit('destroyed', reason);
    if (this._ws && this._ws.readyState === 1) {
      this._ws.send(JSON.stringify({ type: 'session-exit', code: -1, reason }));
    }
  }

  toJSON() {
    return {
      id: this.id,
      username: this.username,
      startedAt: this.startedAt,
      lastActivity: new Date(this.lastActivity).toISOString(),
      cols: this.cols,
      rows: this.rows,
      closed: this.closed,
    };
  }
}

// Session registry
const sessions = new Map(); // id → Session

function createSession(username, cols, rows) {
  const userSessions = getUserSessions(username);
  if (userSessions.length >= MAX_SESSIONS_PER_USER) {
    throw new Error(`Maximum sessions (${MAX_SESSIONS_PER_USER}) reached`);
  }
  const id = uuidv4();
  const session = new Session({ id, username, cols, rows });
  sessions.set(id, session);
  session.once('exit',      () => sessions.delete(id));
  session.once('destroyed', () => sessions.delete(id));
  return session;
}

function getSession(id) {
  return sessions.get(id) || null;
}

function getUserSessions(username) {
  return [...sessions.values()].filter(s => s.username === username && !s.closed);
}

function getAllSessions() {
  return [...sessions.values()];
}

function destroySession(id) {
  const s = sessions.get(id);
  if (s) s.destroy('manually closed');
}

function destroyUserSessions(username) {
  getUserSessions(username).forEach(s => s.destroy('user logout'));
}

module.exports = { createSession, getSession, getUserSessions, getAllSessions, destroySession, destroyUserSessions };
