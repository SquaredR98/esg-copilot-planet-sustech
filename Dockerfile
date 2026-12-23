# One image for api, worker and web (pnpm workspace). The service's command picks what runs.
FROM node:24-slim
RUN npm install -g pnpm@12.23.0
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/worker/package.json apps/worker/
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm --filter @esg/web build
# vite preview writes its compiled config here; the app runs as `node`
RUN mkdir -p apps/web/node_modules/.vite-temp \
  && chown node:node apps/web/node_modules/.vite-temp
USER node
