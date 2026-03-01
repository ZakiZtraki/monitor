'use strict';

const jwt = require('jsonwebtoken');

const JWT_SECRET     = process.env.JWT_SECRET     || 'CHANGE_ME_JWT_SECRET_MIN_64_CHARS_XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX';
const REFRESH_SECRET = process.env.REFRESH_SECRET || 'CHANGE_ME_REFRESH_SECRET_MIN_64_CHARS_XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX';
const JWT_EXPIRY     = process.env.JWT_EXPIRY     || '1h';
const REFRESH_EXPIRY = process.env.REFRESH_EXPIRY || '7d';

// In-memory refresh token store — replace with Redis or DB for production
const refreshTokens = new Map(); // token → { username, role, issuedAt }

function issueTokens(user) {
  const payload = { sub: user.username, role: user.role };
  const accessToken  = jwt.sign(payload, JWT_SECRET,     { expiresIn: JWT_EXPIRY });
  const refreshToken = jwt.sign(payload, REFRESH_SECRET, { expiresIn: REFRESH_EXPIRY });
  refreshTokens.set(refreshToken, { username: user.username, role: user.role, issuedAt: Date.now() });
  return { accessToken, refreshToken };
}

function verifyAccess(token) {
  return jwt.verify(token, JWT_SECRET); // throws on invalid/expired
}

function rotateRefresh(oldRefreshToken) {
  const stored = refreshTokens.get(oldRefreshToken);
  if (!stored) throw new Error('Invalid refresh token');
  try {
    jwt.verify(oldRefreshToken, REFRESH_SECRET);
  } catch {
    refreshTokens.delete(oldRefreshToken);
    throw new Error('Refresh token expired or invalid');
  }
  refreshTokens.delete(oldRefreshToken);
  return issueTokens({ username: stored.username, role: stored.role });
}

function revokeRefresh(token) {
  refreshTokens.delete(token);
}

// Express middleware: validates the accessToken from httpOnly cookie
function requireAuth(req, res, next) {
  const token = req.cookies && req.cookies.accessToken;
  if (!token) return res.status(401).json({ error: 'Not authenticated' });
  try {
    req.user = verifyAccess(token);
    next();
  } catch {
    return res.status(401).json({ error: 'Token expired or invalid' });
  }
}

function requireAdmin(req, res, next) {
  requireAuth(req, res, () => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    next();
  });
}

// Used by WebSocket upgrade to authenticate before the WS handshake
function verifyWsToken(cookieHeader) {
  if (!cookieHeader) return null;
  const cookies = Object.fromEntries(
    cookieHeader.split(';').map(c => {
      const [k, ...v] = c.trim().split('=');
      return [k, v.join('=')];
    })
  );
  const token = cookies.accessToken;
  if (!token) return null;
  try {
    return verifyAccess(token);
  } catch {
    return null;
  }
}

// Cookie helpers
const COOKIE_DEFAULTS = {
  httpOnly: true,
  secure: true,        // only over HTTPS
  sameSite: 'strict',
  path: '/',
};

function setAuthCookies(res, { accessToken, refreshToken }) {
  res.cookie('accessToken',  accessToken,  { ...COOKIE_DEFAULTS, maxAge: 60 * 60 * 1000 });         // 1h
  res.cookie('refreshToken', refreshToken, { ...COOKIE_DEFAULTS, maxAge: 7 * 24 * 60 * 60 * 1000 }); // 7d
}

function clearAuthCookies(res) {
  res.clearCookie('accessToken',  COOKIE_DEFAULTS);
  res.clearCookie('refreshToken', COOKIE_DEFAULTS);
}

module.exports = {
  issueTokens, verifyAccess, rotateRefresh, revokeRefresh,
  requireAuth, requireAdmin, verifyWsToken,
  setAuthCookies, clearAuthCookies,
};
