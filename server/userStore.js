'use strict';

const fs   = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const USERS_FILE = process.env.USERS_FILE || path.join(__dirname, '../data/users.json');
const SALT_ROUNDS = 12;

function loadUsers() {
  try {
    if (!fs.existsSync(USERS_FILE)) return {};
    return JSON.parse(fs.readFileSync(USERS_FILE, 'utf8'));
  } catch {
    return {};
  }
}

function saveUsers(users) {
  fs.mkdirSync(path.dirname(USERS_FILE), { recursive: true });
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
}

function getUser(username) {
  const users = loadUsers();
  return users[username] || null;
}

async function createUser(username, password, role = 'user') {
  if (!username || !/^[a-zA-Z0-9_-]{3,32}$/.test(username)) {
    throw new Error('Invalid username (3-32 chars, alphanumeric/underscore/dash)');
  }
  if (!password || password.length < 12) {
    throw new Error('Password must be at least 12 characters');
  }
  const users = loadUsers();
  if (users[username]) throw new Error('User already exists');

  const hash = await bcrypt.hash(password, SALT_ROUNDS);
  users[username] = { username, hash, role, createdAt: new Date().toISOString() };
  saveUsers(users);
  return { username, role };
}

async function verifyPassword(username, password) {
  const user = getUser(username);
  if (!user) return null;
  const ok = await bcrypt.compare(password, user.hash);
  return ok ? { username: user.username, role: user.role } : null;
}

async function changePassword(username, newPassword) {
  if (!newPassword || newPassword.length < 12) {
    throw new Error('Password must be at least 12 characters');
  }
  const users = loadUsers();
  if (!users[username]) throw new Error('User not found');
  users[username].hash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  saveUsers(users);
}

function listUsers() {
  const users = loadUsers();
  return Object.values(users).map(({ username, role, createdAt }) => ({ username, role, createdAt }));
}

module.exports = { getUser, createUser, verifyPassword, changePassword, listUsers };
