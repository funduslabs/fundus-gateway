#!/bin/sh
# Prints the current authenticator code of a person whose authenticator the
# seed enrolled (the operator's: the platform asks operators for one), e.g.
# `pnpm demo:code operator@example.com`. Everyone else signs in with the code
# Mailpit shows.
set -eu

exec node "$(dirname "$0")/code.ts" "${1:-operator@example.com}"
