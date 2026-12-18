# syntax=docker/dockerfile:1.7

FROM node:24-alpine AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN apk upgrade --no-cache && corepack enable

FROM base AS dependencies
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY patches ./patches
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile

FROM base AS builder
WORKDIR /app
ARG IT_TOOLS_DEPLOYMENT_REGION
ARG IT_TOOLS_APP_REVISION
ARG IT_TOOLS_CSP_MODE="report-only"
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY=""
ENV IT_TOOLS_DEPLOYMENT_REGION=$IT_TOOLS_DEPLOYMENT_REGION
ENV IT_TOOLS_APP_REVISION=$IT_TOOLS_APP_REVISION
ENV IT_TOOLS_CSP_MODE=$IT_TOOLS_CSP_MODE
ENV NEXT_PUBLIC_PWA_REVISION=$IT_TOOLS_APP_REVISION
ENV NEXT_PUBLIC_TURNSTILE_SITE_KEY=$NEXT_PUBLIC_TURNSTILE_SITE_KEY
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
RUN node --input-type=module -e "import contract from './config/deployment-regions.json' with { type: 'json' }; if (!Object.keys(contract.regions).includes(process.env.IT_TOOLS_DEPLOYMENT_REGION) || !new RegExp(contract.artifact.revisionPattern).test(process.env.IT_TOOLS_APP_REVISION ?? '')) process.exit(1)"
RUN pnpm build

FROM node:24-alpine AS runner
WORKDIR /app
RUN apk upgrade --no-cache && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack
ARG IT_TOOLS_DEPLOYMENT_REGION
ARG IT_TOOLS_APP_REVISION
ARG IT_TOOLS_CSP_MODE="report-only"
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY=""
LABEL org.opencontainers.image.source="https://github.com/oaixnah/it-tools"
LABEL org.opencontainers.image.revision=$IT_TOOLS_APP_REVISION
LABEL com.it-tools.deployment-region=$IT_TOOLS_DEPLOYMENT_REGION
ENV NODE_ENV=production
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
ENV IT_TOOLS_DEPLOYMENT_REGION=$IT_TOOLS_DEPLOYMENT_REGION
ENV IT_TOOLS_APP_REVISION=$IT_TOOLS_APP_REVISION
ENV IT_TOOLS_CSP_MODE=$IT_TOOLS_CSP_MODE
ENV NEXT_PUBLIC_PWA_REVISION=$IT_TOOLS_APP_REVISION
ENV NEXT_PUBLIC_TURNSTILE_SITE_KEY=$NEXT_PUBLIC_TURNSTILE_SITE_KEY
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/deploy/start-container.mjs ./deploy/start-container.mjs
COPY --from=builder --chown=nextjs:nodejs /app/src/lib/deployment/runtime-contract.mjs ./src/lib/deployment/runtime-contract.mjs
COPY --from=builder --chown=nextjs:nodejs /app/config/deployment-regions.json ./config/deployment-regions.json
USER nextjs
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/health').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"]
ENTRYPOINT ["node", "deploy/start-container.mjs"]
CMD ["node", "server.js"]
