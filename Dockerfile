FROM node:22-bookworm-slim AS node
WORKDIR /app/backend
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
COPY backend/package*.json ./
RUN npm ci --include=dev
COPY backend/prisma ./prisma
COPY backend/prisma.config.ts ./
RUN DATABASE_URL=postgresql://localhost/build_only npm run db:generate && npm prune --omit=dev --ignore-scripts

FROM python:3.11-slim-bookworm
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl libstdc++6 && rm -rf /var/lib/apt/lists/*
COPY optimizer/requirements.txt /app/optimizer/requirements.txt
RUN pip install --no-cache-dir -r /app/optimizer/requirements.txt
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /app/backend/node_modules /app/backend/node_modules
COPY backend/src /app/backend/src
COPY backend/package.json /app/backend/package.json
COPY optimizer/app /app/optimizer/app
COPY deploy/start.sh /app/start.sh
RUN sed -i 's/\r$//' /app/start.sh
ENV NODE_ENV=production PYTHONUNBUFFERED=1 OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
CMD ["bash", "/app/start.sh"]
