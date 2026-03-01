'use strict';

const express = require('express');
const rateLimit = require('express-rate-limit');
const { verifyPassword } = require('../userStore');
const {
  issueTokens, rotateRefresh, revokeRefresh, requireAuth, requireAdmin,
  setAuthCookies, clearAuthCookies,
  listUsers, createUser,
} = require('../auth');
const userStore = require('../userStore');

const router = express.Router();

// Strict rate limit for login attempts
const authLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000', 10),
  max: parseInt(process.env.AUTH_RATE_LIMIT_MAX || '10', 10),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later' },
});

// POST /api/auth/login
router.post('/login', authLimiter, async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password required' });
  }
  const user = await verifyPassword(String(username), String(password));
  if (!user) {
    // Uniform delay to prevent timing attacks
    await new Promise(r => setTimeout(r, 500));
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  const tokens = issueTokens(user);
  setAuthCookies(res, tokens);
  return res.json({ username: user.username, role: user.role });
});

// POST /api/auth/refresh — rotate refresh token
router.post('/refresh', authLimiter, (req, res) => {
  const token = req.cookies && req.cookies.refreshToken;
  if (!token) return res.status(401).json({ error: 'No refresh token' });
  try {
    const tokens = rotateRefresh(token);
    setAuthCookies(res, tokens);
    return res.json({ ok: true });
  } catch (err) {
    clearAuthCookies(res);
    return res.status(401).json({ error: err.message });
  }
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  const token = req.cookies && req.cookies.refreshToken;
  if (token) revokeRefresh(token);
  clearAuthCookies(res);
  return res.json({ ok: true });
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  return res.json({ username: req.user.sub, role: req.user.role });
});

// Admin: list users
router.get('/users', requireAdmin, (req, res) => {
  res.json(userStore.listUsers());
});

// Admin: create user
router.post('/users', requireAdmin, async (req, res) => {
  const { username, password, role } = req.body;
  try {
    const user = await userStore.createUser(username, password, role);
    res.status(201).json(user);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;
