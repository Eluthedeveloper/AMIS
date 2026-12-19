# Build context: repository root
FROM node:22-alpine AS build
WORKDIR /repo
COPY package.json package-lock.json ./
COPY apps/backend/package.json apps/backend/package.json
COPY apps/frontend/package.json apps/frontend/package.json
COPY scripts scripts
RUN npm ci
COPY apps/backend apps/backend
RUN npm run build:node -w @bva/backend

FROM node:22-alpine AS runner
ENV NODE_ENV=production
WORKDIR /repo
RUN addgroup -S app && adduser -S app -G app
COPY package.json package-lock.json ./
COPY apps/backend/package.json apps/backend/package.json
COPY apps/frontend/package.json apps/frontend/package.json
COPY scripts scripts
RUN npm ci --omit=dev
COPY --from=build /repo/apps/backend/dist-node apps/backend/dist-node
COPY --from=build /repo/apps/backend/drizzle apps/backend/drizzle
RUN chown -R app:app /repo
USER app
WORKDIR /repo/apps/backend
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://localhost:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist-node/src-node/main.js"]
