'use strict';

const express = require('express');
const { requireAuth, requireAdmin } = require('../auth');
const sm = require('../sessionManager');

const router = express.Router();

// GET /api/sessions — list caller's active sessions
router.get('/sessions', requireAuth, (req, res) => {
  const list = sm.getUserSessions(req.user.sub).map(s => s.toJSON());
  res.json(list);
});

// POST /api/sessions — create a new Claude Code session
router.post('/sessions', requireAuth, (req, res) => {
  const { cols = 80, rows = 24 } = req.body;
  try {
    const session = sm.createSession(req.user.sub, Number(cols), Number(rows));
    res.status(201).json(session.toJSON());
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE /api/sessions/:id — terminate a session
router.delete('/sessions/:id', requireAuth, (req, res) => {
  const session = sm.getSession(req.params.id);
  if (!session) return res.status(404).json({ error: 'Session not found' });
  if (session.username !== req.user.sub && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden' });
  }
  sm.destroySession(req.params.id);
  res.json({ ok: true });
});

// Admin: list all sessions
router.get('/admin/sessions', requireAdmin, (req, res) => {
  res.json(sm.getAllSessions().map(s => s.toJSON()));
});

module.exports = router;
