# Node 22.23.2 (Strapi 5.65+ needs >=22.19). Pinned by digest so a stale or moved tag cannot change the runtime.
ARG NODE_IMAGE=node:22.23.2@sha256:dd5847a04b0deee391fa145f1f4c6d214196668b6bcc7988ebed67249f226844
FROM ${NODE_IMAGE} AS build
WORKDIR /opt/app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# Public metadata only, never a secret. Match this to runtime CMS_PUBLIC_URL.
ARG CMS_PUBLIC_URL
RUN CMS_PUBLIC_URL=${CMS_PUBLIC_URL} node scripts/container-build.cjs && npm prune --omit=dev --no-audit --no-fund
RUN mkdir -p .tmp public/uploads database/migrations

FROM ${NODE_IMAGE} AS runtime
ENV NODE_ENV=production STRAPI_TELEMETRY_DISABLED=true
WORKDIR /opt/app
COPY --from=build --chown=node:node /opt/app ./
RUN chown node:node /opt/app
USER node
CMD ["npm", "start"]
