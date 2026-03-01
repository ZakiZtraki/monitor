# ── Stage 1: Build frontend ───────────────────────────────────────────────────
FROM node:22-alpine AS client-build

WORKDIR /build/client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

# ── Stage 2: Production image ─────────────────────────────────────────────────
FROM node:22-alpine

# Install build tools needed for node-pty (native addon)
RUN apk add --no-cache python3 make g++ bash openssl

WORKDIR /app

# Backend dependencies
COPY package*.json ./
RUN npm ci --omit=dev

# Backend source
COPY server/ ./server/
COPY scripts/ ./scripts/

# Compiled frontend
COPY --from=client-build /build/client/dist ./client/dist

# Data dir (volume mount in production)
RUN mkdir -p /app/data /app/certs

# Drop root — run as node user
USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget -qO- --no-check-certificate https://localhost:3000/healthz || exit 1

CMD ["node", "server/index.js"]
