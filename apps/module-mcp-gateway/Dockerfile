# syntax=docker/dockerfile:1
#
# The image module-mcp-gateway: the build of the console module, served as
# static files, as fundusstack's app-platform image serves the host. Built
# from the repository root with a read-only token for the restricted
# @fundusstack packages of npm:
#
#   docker build --secret id=npm_read_token,env=NPM_READ_TOKEN \
#     -f apps/module-mcp-gateway/Dockerfile -t module-mcp-gateway .
#
# It serves port 8080 with @fundusstack/server-sdk/static (server/serve.ts):
# plain HTTP with the image's own fundus.config.yaml, mutual TLS with the
# internal authority when the installation mounts one whose section
# `moduleMcpGateway` names TLS files. The platform's gateway fetches the
# files there and serves them to browsers below /_modules/mcp-gateway/.

# Tag and digest; Renovate updates both.
ARG NODE_IMAGE=node:24.23.0-alpine3.24@sha256:da569d43a16b0fb87cfd57abdbf55e8bf7175a19683ebca4328bbddb68061a4c

# The build output is static files and one bundled script, so it is built
# once on the build machine's platform for every target platform.
FROM --platform=$BUILDPLATFORM ${NODE_IMAGE} AS build
ENV CI=true HUSKY=0
WORKDIR /repo
# pnpm in the version of `packageManager` in package.json.
RUN corepack enable
COPY . .
# The token is mounted for this step only and never written to a layer;
# the repository's .npmrc reads it from NPM_READ_TOKEN.
RUN --mount=type=secret,id=npm_read_token,env=NPM_READ_TOKEN,required=true \
    --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --filter "@fundusstack/module-mcp-gateway..."
# In dependency order: the workspace packages, then both builds of the module,
# dist/ and with the guided tour dist-tour/, and its server in bundle/serve.js.
RUN pnpm --filter "@fundusstack/module-mcp-gateway..." run build

FROM ${NODE_IMAGE}
# Version labels (OCI image spec), set by the release workflow.
ARG VERSION=0.0.0-dev
ARG REVISION=unknown
ARG CREATED=unknown
LABEL org.opencontainers.image.title="module-mcp-gateway" \
      org.opencontainers.image.description="The console module of the Fundus MCP Gateway, served as static files." \
      org.opencontainers.image.source="https://github.com/funduslabs/fundus-mcp-gateway" \
      org.opencontainers.image.url="https://github.com/funduslabs/fundus-mcp-gateway/tree/main/apps/module-mcp-gateway" \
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
      /usr/local/bin/corepack /usr/local/bin/yarn /usr/local/bin/yarnpkg /opt/yarn-* \
    && mkdir -p /etc/fundus \
    && printf 'moduleMcpGateway: {}\n' > /etc/fundus/fundus.config.yaml
ENV NODE_ENV=production \
    FUNDUS_CONFIG=/etc/fundus/fundus.config.yaml \
    FUNDUS_VERSION=${VERSION}
WORKDIR /app
# Owned by root and read-only for the server's user, so the container can
# run with a read-only root file system.
COPY --from=build /repo/apps/module-mcp-gateway/bundle/serve.js ./serve.js
COPY --from=build /repo/apps/module-mcp-gateway/dist /srv
# The same console with the guided tour, served instead with
# `moduleMcpGateway.directory: /srv-tour`.
COPY --from=build /repo/apps/module-mcp-gateway/dist-tour /srv-tour
# The `node` user of the base image, by id so that runtimes can verify it
# is not root.
USER 1000:1000
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
  CMD ["node", "/app/serve.js", "health"]
CMD ["node", "/app/serve.js"]
