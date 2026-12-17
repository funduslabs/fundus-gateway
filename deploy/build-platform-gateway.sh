#!/bin/sh
# Builds the image of the platform's gateway, service-gateway of fundusstack,
# as fundus-gateway:<version>: fundusstack publishes the image fundus-platform
# but none of service-gateway yet, which every installation of the current
# platform runs in front of it (README.md, "Start"). It is built from the
# commit fundus-platform of the same version was built from (the image's
# org.opencontainers.image.revision), so platform and gateway match.
#
#   ./build-platform-gateway.sh                    # clones fundusstack (needs read access)
#   FUNDUSSTACK_DIR=~/src/fundusstack ./build-platform-gateway.sh   # a checkout that has the commit
#
# Does nothing when the image exists already.
set -eu

# fundus-platform 0.15.0 (ghcr.io/funduslabs/fundus-platform:0.15.0) and its source.
version=0.15.0
revision=8089b782edacb733203d8ebad98e77fc5d5b951e
image=${FUNDUS_GATEWAY_IMAGE:-fundus-gateway:$version}

if docker image inspect "$image" > /dev/null 2>&1; then
  echo "$image exists."
  exit 0
fi
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
if [ -n "${FUNDUSSTACK_DIR:-}" ]; then
  git -C "$FUNDUSSTACK_DIR" cat-file -e "$revision^{commit}" 2> /dev/null || git -C "$FUNDUSSTACK_DIR" fetch -q origin "$revision"
  git -C "$FUNDUSSTACK_DIR" archive "$revision" | tar -x -C "$work"
else
  git -C "$work" init -q
  git -C "$work" fetch -q --depth 1 "${FUNDUSSTACK_REPOSITORY:-https://github.com/funduslabs/fundusstack.git}" "$revision"
  git -C "$work" checkout -q FETCH_HEAD
fi
docker build -q -f "$work/apps/service-gateway/Dockerfile" \
  --build-arg VERSION="$version" --build-arg REVISION="$revision" -t "$image" "$work"
echo "Built $image from fundusstack $revision."
