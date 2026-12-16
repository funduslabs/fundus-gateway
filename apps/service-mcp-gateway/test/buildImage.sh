#!/bin/sh
# Builds the gateway image the features run against (test/support/service/gatewayImage.ts) from the
# Dockerfile, as CI builds the image it scans. Needs a read-only token of the npm organisation
# fundusstack in NPM_READ_TOKEN.
set -eu
cd "$(dirname "$0")/../../.."
docker build --secret id=npm_read_token,env=NPM_READ_TOKEN \
  -f apps/service-mcp-gateway/Dockerfile \
  -t fundus-mcp-gateway:features .
