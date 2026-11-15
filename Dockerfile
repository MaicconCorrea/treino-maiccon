# syntax=docker/dockerfile:1.7
# treino-maiccon (PWA de treino) no servidor próprio (KoreCloud), ao lado do painel da Outtax.
# Na Vercel este arquivo é ignorado. Aqui a compilação liga NEXT_STANDALONE=1 (ver next.config.ts).
# Os valores públicos do Supabase vêm do arquivo de produção versionado no repositório (lido pelo next build).
# Os segredos ficam em /opt/treino/.env.producao no servidor e só são lidos na hora de rodar.
# Publicar no servidor: sudo /opt/treino/deploy-treino.sh [sha|ramo]

ARG NODE_IMG=node:22-bookworm-slim

FROM ${NODE_IMG} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund

FROM deps AS build
ENV NEXT_TELEMETRY_DISABLED=1 \
    NEXT_STANDALONE=1
COPY . .
RUN --mount=type=cache,target=/app/.next/cache npm run build

FROM ${NODE_IMG} AS run
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates tzdata && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    TZ=America/Sao_Paulo
WORKDIR /app
# este projeto não tem pasta public (ícones e manifest saem de app/)
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
RUN mkdir -p /app/.next/cache && chown -R node:node /app/.next/cache
USER node
ARG REVISAO=desconhecida
LABEL org.opencontainers.image.revision=$REVISAO
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=10s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/login',{redirect:'manual'}).then(r=>process.exit(r.status<500?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
