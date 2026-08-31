FROM node:20-alpine AS build
WORKDIR /app
RUN corepack enable
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* ./
COPY apps/server/package.json apps/server/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile || pnpm install
COPY packages/shared packages/shared
COPY apps/server apps/server
RUN cd packages/shared && pnpm build
RUN cd apps/server && pnpm prisma generate && pnpm build

FROM node:20-alpine
WORKDIR /app
RUN apk add --no-cache docker-cli curl tzdata
ENV NODE_ENV=production ROLE=api
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/apps/server/dist ./apps/server/dist
COPY --from=build /app/apps/server/prisma ./apps/server/prisma
COPY --from=build /app/apps/server/package.json ./apps/server/
COPY --from=build /app/apps/server/VERSION ./apps/server/VERSION
COPY --from=build /app/packages/shared/package.json ./packages/shared/
COPY --from=build /app/packages/shared/dist ./packages/shared/dist
COPY docker/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD curl -sf http://localhost:4000/api/health || exit 1
ENTRYPOINT ["/entrypoint.sh"]
