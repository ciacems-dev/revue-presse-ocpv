# Revue de presse OCPV — image de production
FROM node:20-bookworm-slim

# Chromium (génération des PDF) + polices pour un rendu fidèle
RUN apt-get update \
 && apt-get install -y --no-install-recommends chromium fonts-dejavu fonts-liberation fonts-noto-core ca-certificates tzdata \
 && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production \
    CHROME_PATH=/usr/bin/chromium \
    TZ=Africa/Abidjan \
    PORT=8080 \
    DATA_DIR=/app/data

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY src ./src
COPY public ./public
COPY scripts ./scripts
COPY VERSION CHANGELOG.md ./

RUN mkdir -p /app/data && chown -R node:node /app
USER node
EXPOSE 8080
HEALTHCHECK --interval=60s --timeout=5s CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "src/server.js"]
