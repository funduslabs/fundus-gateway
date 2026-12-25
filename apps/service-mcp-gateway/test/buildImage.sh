#!/bin/sh
# Builds the gateway image the features run against from the Dockerfile, as CI builds the image it
# scans, under the tag of this checkout (test/support/service/gatewayImage.ts). Needs a read-only
# token of the npm organisation fundusstack in NPM_READ_TOKEN.
#
# Afterwards it removes the test images nobody needs any more: those a newer build replaced, and
# those of checkouts that are gone. Docker keeps one that a container still uses.
set -eu
cd "$(dirname "$0")/../../.."
checkout="$(pwd -P)"
image="$(node apps/service-mcp-gateway/test/support/service/gatewayImage.ts)"
# The label is the same in fundus-cloud, so each repository also removes what the other left behind.
label=com.funduslabs.test-checkout

docker build --secret id=npm_read_token,env=NPM_READ_TOKEN \
  -f apps/service-mcp-gateway/Dockerfile \
  --label "$label=$checkout" \
  -t "$image" .

docker image prune --force --filter "label=$label" > /dev/null || true
docker image ls --filter "label=$label" --format '{{.Repository}}:{{.Tag}}' | while read -r known; do
  owner="$(docker image inspect --format "{{index .Config.Labels \"$label\"}}" "$known" 2> /dev/null || true)"
  if [ -n "$owner" ] && [ ! -d "$owner" ]; then docker image rm "$known" > /dev/null || true; fi
done
