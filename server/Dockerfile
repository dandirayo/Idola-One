# Pinned Node 24 Alpine runtime untuk Idola One Backend API (Non-Root)
FROM node:24-alpine

WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund

COPY src ./src
COPY sql ./sql

RUN addgroup -S idola && adduser -S idola -G idola && chown -R idola:idola /app
USER idola

EXPOSE 4100

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:4100/health/live || exit 1

CMD ["node", "src/index.mjs"]
