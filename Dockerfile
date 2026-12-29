FROM node:24-bookworm-slim AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --include=dev --no-audit
COPY . .
RUN npm run assets:check && ./node_modules/.bin/vite build && npm prune --omit=dev --no-audit

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production DRESSCODE_HOST=0.0.0.0 PORT=4173
RUN mkdir /state && chown node:node /state
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY package.json tsconfig.json ./
COPY server ./server
COPY src ./src
USER node
EXPOSE 4173
CMD ["node","--import","tsx","server/start.ts"]
