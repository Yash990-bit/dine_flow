FROM node:22-alpine AS base

WORKDIR /app/apps/web

RUN corepack enable && corepack prepare pnpm@10.20.0 --activate

COPY apps/web/package.json apps/web/pnpm-lock.yaml* ./
RUN pnpm install --frozen-lockfile || pnpm install

COPY apps/web ./
RUN pnpm build

EXPOSE 3000

CMD ["pnpm", "start"]
