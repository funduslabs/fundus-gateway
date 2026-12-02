# The stub upstream MCP server and the webhook receiver of the scripted
# first run as one image, for clusters that cannot mount the checkout (the
# chart's first run on kind, ci.yml). Built from the repository root:
#
#   docker build -f deploy/e2e/stub/Dockerfile -t fundus-first-run-fixtures:ci .
#
# `node deploy/e2e/stub/serveStub.ts` (port 4000) or
# `node deploy/e2e/stub/serveWebhookReceiver.ts` (port 4100). Plain Node:
# the stub imports the upstream package by its path, the receiver nothing.
FROM node:24.11.1-alpine
WORKDIR /repo
COPY packages/mcp-gateway-upstream/src packages/mcp-gateway-upstream/src
COPY deploy/e2e/stub deploy/e2e/stub
USER node
