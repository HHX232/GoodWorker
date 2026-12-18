FROM node:22-alpine AS deps
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app
COPY package*.json ./
COPY scripts ./scripts
RUN npm install --prefer-offline

FROM node:22-alpine AS builder
RUN apk add --no-cache openssl
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production
ARG NEXT_PUBLIC_ANALYTICS_TEST_MODE=false
ENV NEXT_PUBLIC_APP_URL=https://goodworker.up.railway.app
ENV NEXT_PUBLIC_API_URL_SECOND=https://goodworker.up.railway.app
# inlined into the client bundle at build (folder cover photos, covers.ts)
ENV NEXT_PUBLIC_S3_PUBLIC_URL=https://ec2d0826-ed65-4e17-9296-2eb821c2e6bb.srvstatic.kz
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build"
RUN npx prisma generate
RUN npm run build

FROM node:22-alpine AS runner
RUN apk add --no-cache openssl
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV NEXT_PUBLIC_APP_URL=https://goodworker.up.railway.app
ENV NEXT_PUBLIC_API_URL_SECOND=https://goodworker.up.railway.app
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/scripts ./scripts
COPY --chown=nextjs:nodejs entrypoint.sh ./entrypoint.sh
RUN chmod +x ./entrypoint.sh && mkdir -p .next/cache && chown nextjs:nodejs .next/cache
USER nextjs
EXPOSE 3000
CMD ["./entrypoint.sh"]