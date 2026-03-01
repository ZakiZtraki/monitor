#!/usr/bin/env node
/**
 * Create or update a user from the command line.
 * Usage: node scripts/create-user.js <username> <password> [role]
 * Role: user | admin  (default: user)
 */
'use strict';

require('dotenv').config();
const userStore = require('../server/userStore');

const [, , username, password, role = 'user'] = process.argv;
if (!username || !password) {
  console.error('Usage: node scripts/create-user.js <username> <password> [role]');
  process.exit(1);
}

userStore.createUser(username, password, role)
  .then(u => console.log(`✓ User created:`, u))
  .catch(err => { console.error('✗', err.message); process.exit(1); });
