# One image for api, worker and web (npm workspaces). The service's command picks what runs.
FROM node:24-slim
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/worker/package.json apps/worker/
COPY apps/web/package.json apps/web/
RUN npm ci
COPY . .
RUN npm run build -w @esg/web
USER node
