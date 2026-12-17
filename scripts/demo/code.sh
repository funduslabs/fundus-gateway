#!/bin/sh
# Prints the current authenticator code of a person whose authenticator the
# seed enrolled (only where the tenant asks for one; the demo's does not),
# e.g. `pnpm demo:code owner@example.com`. Everyone signs in with the code
# Mailpit shows.
set -eu

exec node "$(dirname "$0")/code.ts" "${1:-owner@example.com}"
