#!/bin/sh
# Prints the current authenticator code of a person whose authenticator the
# seed enrolled (the operator's: the platform asks operators for one), e.g.
# `demo/code.sh operator@example.com`. Everyone else signs in with the code
# Mailpit shows.
set -eu

cd "$(dirname "$0")"
exec node seed/code.ts "${1:-operator@example.com}"
