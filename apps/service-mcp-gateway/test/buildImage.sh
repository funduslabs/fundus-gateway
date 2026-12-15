#!/bin/sh
# Builds the gateway image the features run against (test/support/service/gatewayImage.ts) from the
# Dockerfile, as CI builds the image it scans. Needs a read-only token for the @funduslabs packages of
# GitHub Packages in NODE_AUTH_TOKEN.
set -eu
cd "$(dirname "$0")/../../.."
docker build --secret id=npm_token,env=NODE_AUTH_TOKEN -f apps/service-mcp-gateway/Dockerfile \
  -t fundus-mcp-gateway:features .
