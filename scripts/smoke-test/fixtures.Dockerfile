# The stub MCP server and the webhook receiver of the chart's smoke test as
# one image, for clusters that cannot mount the checkout (kind in CI,
# fixtures.yaml). Built from the repository root:
#
#   docker build -f scripts/smoke-test/fixtures.Dockerfile -t fundus-first-run-fixtures:ci .
#
# `node stub.ts` (port 4000) or `node serveWebhookReceiver.ts` (port 4100).
# Plain Node: neither imports anything but Node's own modules.
FROM node:24.11.1-alpine
WORKDIR /fixtures
COPY apps/service-mcp-gateway/bench/call-path/stub.ts scripts/smoke-test/serveWebhookReceiver.ts ./
USER node
