# Claude Code Gateway

A secure web application that lets you interact with **Claude Code** running inside your LAN from anywhere on the internet.

```
Internet browser ──(HTTPS/WSS)──► nginx ──► Node.js app ──► node-pty ──► claude CLI
```

## Features

| Feature | Detail |
|---|---|
| **Secure transport** | TLS 1.2/1.3 (HTTPS + WSS) end-to-end |
| **Authentication** | JWT + bcrypt, httpOnly cookies, auto-refresh |
| **Real terminal** | Full xterm.js terminal — colours, resize, scroll, links |
| **Multiple sessions** | Open several Claude Code sessions simultaneously |
| **Rate limiting** | Login brute-force protection, per-IP API limits |
| **Docker ready** | One-command deploy with nginx reverse proxy |
| **Admin panel** | Create / list users via API |

## Quick start

### 1. Install dependencies

```bash
npm install          # backend
npm run build        # installs client deps and builds the frontend
```

### 2. Run the setup wizard

```bash
npm run setup
```

This will:
- Generate a self-signed TLS certificate (or you can provide your own)
- Create a `.env` file with random JWT secrets
- Create the first admin user

### 3. Start the server

```bash
npm start
```

Open `https://localhost:3000` (or your server's IP/hostname).

---

## Docker deploy

```bash
# 1. Build and start everything
docker compose up -d --build

# 2. Create the admin user inside the container
docker compose exec app node scripts/create-user.js admin 'YourStr0ngPassword!' admin
```

The app is now reachable on **port 443** via nginx.

---

## Configuration

Copy `.env.example` → `.env` and edit:

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | Backend listening port |
| `TLS_CERT` / `TLS_KEY` | `./certs/cert.pem` / `./certs/key.pem` | TLS certificate paths |
| `JWT_SECRET` | *(random)* | Must be 64+ chars |
| `REFRESH_SECRET` | *(random)* | Must be 64+ chars |
| `CLAUDE_BIN` | `/opt/node22/bin/claude` | Path to the `claude` CLI |
| `MAX_SESSIONS_PER_USER` | `3` | Max parallel sessions |
| `SESSION_IDLE_TIMEOUT` | `1800000` | Idle session cleanup (ms) |
| `ALLOWED_ORIGINS` | `https://localhost:3000` | CORS allowed origins |

---

## User management

```bash
# Create a user
node scripts/create-user.js alice 'AlicePass123!' user

# Via API (admin token required)
curl -X POST https://localhost:3000/api/auth/users \
  -H 'Content-Type: application/json' \
  -d '{"username":"bob","password":"BobPass123!","role":"user"}'

# List users
curl https://localhost:3000/api/auth/users
```

---

## Production checklist

- [ ] Replace self-signed cert with a **Let's Encrypt** certificate
- [ ] Set strong, unique `JWT_SECRET` and `REFRESH_SECRET` in `.env`
- [ ] Configure `ALLOWED_ORIGINS` to your public domain
- [ ] Mount `./data` on a persistent volume
- [ ] Enable firewall — only expose ports 80 and 443
- [ ] Set up log rotation for nginx and node

---

## Architecture

```
client/          React + Vite + xterm.js frontend
server/
  index.js       HTTPS server + WebSocket upgrade handler
  auth.js        JWT issuance, verification, cookie helpers
  userStore.js   bcrypt user store (JSON file)
  sessionManager.js  node-pty session lifecycle
  routes/
    auth.js      /api/auth/* endpoints
    api.js       /api/sessions/* endpoints
scripts/
  setup.js       Interactive setup wizard
  create-user.js CLI user creation
nginx/
  nginx.conf     Reverse proxy + TLS termination
Dockerfile       Multi-stage build
docker-compose.yml
```
