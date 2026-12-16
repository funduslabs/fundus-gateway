# The stub MCP server and the webhook receiver of the chart's smoke test as
# one image, for clusters that cannot mount the checkout (kind in CI,
# fixtures.yaml). Built from the repository root:
#
#   docker build -f scripts/smoke-test/fixtures.Dockerfile -t fundus-first-run-fixtures:ci .
#
# `node stub.ts` (port 4000) or `node serveWebhookReceiver.ts` (port 4100).
# Plain Node: neither imports anything but Node's own modules.
# The base of the gateway image (apps/service-mcp-gateway/Dockerfile), with
# Alpine's security fixes and without package managers, so CI's scan finds no
# fixed HIGH or CRITICAL finding.
FROM node:24.23.0-alpine3.24@sha256:da569d43a16b0fb87cfd57abdbf55e8bf7175a19683ebca4328bbddb68061a4c
RUN apk upgrade --no-cache \
    && rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx \
      /usr/local/bin/corepack /usr/local/bin/yarn /usr/local/bin/yarnpkg /opt/yarn-*
WORKDIR /fixtures
COPY apps/service-mcp-gateway/bench/call-path/stub.ts scripts/smoke-test/serveWebhookReceiver.ts ./
USER node
