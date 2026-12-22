# syntax=docker/dockerfile:1@sha256:572cebbc2b15e6f84c077742952674889cb63cd5e9b80abdffcbe587b6f19183
#
# The image service-mcp-gateway: the service's Nitro build, without any file
# of the console module, which ships as the image module-mcp-gateway
# (apps/module-mcp-gateway/Dockerfile). Built from the repository root with a read-only token
# of the npm organisation fundusstack for the @fundusstack packages:
#
#   docker build --secret id=npm_read_token,env=NPM_READ_TOKEN \
#     -f apps/service-mcp-gateway/Dockerfile -t fundus-mcp-gateway .
#
# The image holds no installation configuration: mount
# fundus.config.yaml at /etc/fundus/fundus.config.yaml (or set
# FUNDUS_CONFIG) and pass its secrets as environment variables.

# Tag and digest; Renovate updates both.
ARG NODE_IMAGE=node:24.23.0-alpine3.24@sha256:da569d43a16b0fb87cfd57abdbf55e8bf7175a19683ebca4328bbddb68061a4c

# The build output is plain JavaScript (no native modules), so it is built
# once on the build machine's platform for every target platform.
FROM --platform=$BUILDPLATFORM ${NODE_IMAGE} AS build
ENV CI=true HUSKY=0
WORKDIR /repo
# pnpm in the version of `packageManager` in package.json.
RUN corepack enable
COPY . .
# The token is mounted for this step only and never written to a layer; the
# repository's .npmrc reads NPM_READ_TOKEN.
RUN --mount=type=secret,id=npm_read_token,env=NPM_READ_TOKEN,required=true \
    --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --filter "@fundusstack/service-mcp-gateway..."
# In dependency order: the workspace packages, then the Nitro build of the
# service, which bundles every dependency of the service into `.output/`.
RUN pnpm --filter "@fundusstack/service-mcp-gateway..." run build

FROM ${NODE_IMAGE}
# Version labels (OCI image spec), set by the release workflow.
ARG VERSION=0.0.0-dev
ARG REVISION=unknown
ARG CREATED=unknown
LABEL org.opencontainers.image.title="service-mcp-gateway" \
      org.opencontainers.image.description="The Fundus MCP Gateway: approve, govern and prove every access of AI agents to internal systems via MCP." \
      org.opencontainers.image.source="https://github.com/funduslabs/fundus-mcp-gateway" \
      org.opencontainers.image.url="https://github.com/funduslabs/fundus-mcp-gateway/tree/main/apps/service-mcp-gateway" \
      org.opencontainers.image.licenses="Apache-2.0" \
      org.opencontainers.image.vendor="Fundus" \
      org.opencontainers.image.version="${VERSION}" \
      org.opencontainers.image.revision="${REVISION}" \
      org.opencontainers.image.created="${CREATED}"
# Alpine's security fixes, which reach the repositories before a new Node
# image does (CI's scan fails on fixed HIGH or CRITICAL findings). The
# runtime needs node only: no package managers in the image.
RUN apk upgrade --no-cache \
    && rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx \
      /usr/local/bin/corepack /usr/local/bin/yarn /usr/local/bin/yarnpkg /opt/yarn-*
ENV NODE_ENV=production \
    PORT=3000 \
    FUNDUS_CONFIG=/etc/fundus/fundus.config.yaml
WORKDIR /app
# Owned by root and read-only for the service user, so the container can run
# with a read-only root file system; migrations are read from the working
# directory.
COPY --from=build /repo/apps/service-mcp-gateway/.output ./.output
COPY --from=build /repo/apps/service-mcp-gateway/migrations ./migrations
# The `node` user of the base image, by id so that runtimes can verify it
# is not root.
USER 1000:1000
EXPOSE 3000
# Ready once migrated and connected to PostgreSQL and Valkey. Over HTTPS
# with `http.tls`, whose health checks need no client certificate; the probe
# asks its own process, so it checks no certificate.
HEALTHCHECK --interval=10s --timeout=3s --start-period=30s --retries=3 \
  CMD wget -q -O /dev/null "http://127.0.0.1:${PORT}/api/mcp-gateway/v1/health/ready" \
    || wget -q --no-check-certificate -O /dev/null "https://127.0.0.1:${PORT}/api/mcp-gateway/v1/health/ready" || exit 1
CMD ["node", "--enable-source-maps", ".output/server/index.mjs"]
