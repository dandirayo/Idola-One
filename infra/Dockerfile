# Multi-stage Dockerfile untuk Idola One Frontend/PWA (Self-Hosted VPS Ready)
# Image versi tetap (tanpa tag :latest), non-root user, tanpa secret di dalam image.

FROM node:24-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY index.html tsconfig.json vite.config.ts ./
COPY public ./public
COPY src ./src

ARG VITE_BASE=/
ARG VITE_API_ENABLED=true
ENV VITE_BASE=${VITE_BASE}
ENV VITE_API_ENABLED=${VITE_API_ENABLED}
RUN npm run build

FROM nginx:1.27-alpine AS runtime

# Konfigurasi nginx non-root pada port 8080 (internal container, tidak diekspos langsung ke publik)
RUN sed -i 's|/run/nginx.pid|/tmp/nginx.pid|g; /^user /d' /etc/nginx/nginx.conf && \
    mkdir -p /var/cache/nginx && \
    chown -R nginx:nginx /var/cache/nginx /usr/share/nginx/html /etc/nginx/conf.d

COPY --from=builder --chown=nginx:nginx /app/dist /usr/share/nginx/html

RUN cat <<'EOF' > /etc/nginx/conf.d/default.conf
server {
  listen 8080;
  server_name _;
  root /usr/share/nginx/html;
  index index.html;

  location = /health {
    access_log off;
    add_header Content-Type application/json;
    return 200 '{"status":"ok","service":"idola-one-web"}';
  }

  location /assets/ {
    expires 30d;
    add_header Cache-Control "public, immutable";
  }

  location / {
    try_files $uri $uri/ /index.html;
  }
}
EOF

USER nginx
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/health || exit 1
