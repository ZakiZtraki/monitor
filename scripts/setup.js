#!/usr/bin/env node
/**
 * Interactive setup script:
 *   1. Generates a self-signed TLS certificate for HTTPS
 *   2. Creates a .env file from .env.example with random secrets
 *   3. Creates the admin user
 *
 * Run: node scripts/setup.js
 */

'use strict';

const { execSync, spawnSync } = require('child_process');
const fs   = require('fs');
const path = require('path');
const crypto = require('crypto');
const readline = require('readline');

const ROOT = path.join(__dirname, '..');

function prompt(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise(resolve => rl.question(question, ans => { rl.close(); resolve(ans.trim()); }));
}

function randomSecret(len = 64) {
  return crypto.randomBytes(len).toString('base64url');
}

async function generateCerts(certsDir, hostname) {
  fs.mkdirSync(certsDir, { recursive: true });
  const certPath = path.join(certsDir, 'cert.pem');
  const keyPath  = path.join(certsDir, 'key.pem');

  if (fs.existsSync(certPath) && fs.existsSync(keyPath)) {
    console.log('✓ TLS certs already exist — skipping generation');
    return;
  }

  console.log(`\nGenerating self-signed TLS certificate for: ${hostname}`);
  const result = spawnSync('openssl', [
    'req', '-x509', '-newkey', 'rsa:4096',
    '-keyout', keyPath,
    '-out', certPath,
    '-days', '365',
    '-nodes',
    '-subj', `/CN=${hostname}`,
    '-addext', `subjectAltName=DNS:${hostname},DNS:localhost,IP:127.0.0.1`,
  ], { stdio: 'inherit' });

  if (result.status !== 0) {
    console.error('✗ openssl not found or failed. Install openssl and re-run, or provide your own certs.');
    process.exit(1);
  }
  console.log(`✓ Certs written to ${certsDir}/`);
}

function createEnv(hostname, port) {
  const envPath     = path.join(ROOT, '.env');
  const examplePath = path.join(ROOT, '.env.example');
  if (fs.existsSync(envPath)) {
    console.log('✓ .env already exists — skipping');
    return;
  }
  let content = fs.readFileSync(examplePath, 'utf8');
  content = content
    .replace(/^PORT=.*/m,            `PORT=${port}`)
    .replace(/^JWT_SECRET=.*/m,      `JWT_SECRET=${randomSecret()}`)
    .replace(/^REFRESH_SECRET=.*/m,  `REFRESH_SECRET=${randomSecret()}`)
    .replace(/^ALLOWED_ORIGINS=.*/m, `ALLOWED_ORIGINS=https://${hostname}:${port}`);
  fs.writeFileSync(envPath, content, 'utf8');
  console.log('✓ .env created with random secrets');
}

async function createAdminUser(username, password) {
  // Load .env before using userStore
  require('dotenv').config({ path: path.join(ROOT, '.env') });
  const userStore = require(path.join(ROOT, 'server/userStore'));
  try {
    await userStore.createUser(username, password, 'admin');
    console.log(`✓ Admin user "${username}" created`);
  } catch (err) {
    if (err.message === 'User already exists') {
      console.log(`✓ Admin user "${username}" already exists`);
    } else {
      throw err;
    }
  }
}

async function main() {
  console.log('\n╔══════════════════════════════════════╗');
  console.log('║   Claude Code Gateway — Setup Wizard  ║');
  console.log('╚══════════════════════════════════════╝\n');

  const hostname  = await prompt('Hostname or IP for TLS cert [localhost]: ') || 'localhost';
  const port      = await prompt('Server port [3000]: ') || '3000';
  const adminUser = await prompt('Admin username [admin]: ') || 'admin';
  let adminPass;
  while (true) {
    adminPass = await prompt('Admin password (min 12 chars): ');
    if (adminPass.length >= 12) break;
    console.log('  ✗ Password must be at least 12 characters');
  }

  await generateCerts(path.join(ROOT, 'certs'), hostname);
  createEnv(hostname, port);
  await createAdminUser(adminUser, adminPass);

  console.log('\n✅ Setup complete! To start the server:');
  console.log('   npm install');
  console.log('   npm run build      # builds the frontend');
  console.log('   npm start\n');
}

main().catch(err => { console.error(err.message); process.exit(1); });
