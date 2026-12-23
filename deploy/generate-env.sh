#!/bin/sh
# Writes .env next to this script with random secrets for the bundle, or
# the file named by the first argument (relative to this script's
# directory; the local demo writes demo/.generated/.env), and the master
# keys of the platform and the gateway as the files
# secrets/platform-master-key and secrets/mcp-gateway-master-key next to it, which
# compose.yaml mounts as a secret (a read-only service takes file secrets
# only), and the certificates of mutual TLS (generate-certificates.sh) unless
# certificates/ holds them already. Refuses to overwrite an existing file: its
# passwords are already in the PostgreSQL volume, and the master keys wrap
# the stored secrets' keys.
set -eu

cd "$(dirname "$0")"
env_file=${1:-.env}
key_file=$(dirname "$env_file")/secrets/mcp-gateway-master-key
platform_key_file=$(dirname "$env_file")/secrets/platform-master-key
for file in "$env_file" "$key_file" "$platform_key_file"; do
  if [ -e "$file" ]; then
    echo "$file exists; delete it (and the volumes: docker compose down -v) to start over." >&2
    exit 1
  fi
done

# The key file is readable for the gateway's user in the container; its
# folder keeps it from other users of this machine.
mkdir -p "$(dirname "$key_file")"
chmod 700 "$(dirname "$key_file")"
(umask 022 && openssl rand -base64 32 > "$key_file" && openssl rand -base64 32 > "$platform_key_file")

umask 077
cat > "$env_file" <<ENV
POSTGRES_PASSWORD=$(openssl rand -hex 24)
PLATFORM_DATABASE_OWNER_PASSWORD=$(openssl rand -hex 24)
PLATFORM_DATABASE_APP_PASSWORD=$(openssl rand -hex 24)
SPICEDB_DATABASE_PASSWORD=$(openssl rand -hex 24)
SPICEDB_PRESHARED_KEY=$(openssl rand -hex 24)
PLATFORM_VALKEY_PASSWORD=$(openssl rand -hex 24)
PLATFORM_MASTER_KEY_FILE=$platform_key_file
MCP_GATEWAY_PLATFORM_SECRET=$(openssl rand -hex 32)
MCP_GATEWAY_DATABASE_OWNER_PASSWORD=$(openssl rand -hex 24)
MCP_GATEWAY_DATABASE_APP_PASSWORD=$(openssl rand -hex 24)
MCP_GATEWAY_VALKEY_PASSWORD=$(openssl rand -hex 24)
MCP_GATEWAY_JOURNAL_OWNER_PASSWORD=$(openssl rand -hex 24)
MCP_GATEWAY_JOURNAL_APP_PASSWORD=$(openssl rand -hex 24)
MCP_GATEWAY_CONNECTION_ENCRYPTION_KEY=$(openssl rand -base64 32)
MCP_GATEWAY_MASTER_KEY_FILE=$key_file
MCP_GATEWAY_WEBHOOK_SECRET=whsec_$(openssl rand -base64 32)
MAIL_SIGNING_SECRET=whsec_$(openssl rand -base64 32)
ENV
# The section `setup`, when the caller's environment sets it (README: Run it).
for name in FUNDUS_ADDRESS FUNDUS_SCHEME FUNDUS_ORGANISATION FUNDUS_OWNER_EMAIL; do
  eval "value=\${$name:-}"
  if [ -n "$value" ]; then printf '%s=%s\n' "$name" "$value" >> "$env_file"; fi
done
echo "Wrote $(pwd)/$env_file, $(pwd)/$key_file and $(pwd)/$platform_key_file"
# Also for a bundle from before the module's own image, which has no
# certificate for it yet.
if [ ! -e certificates/products/mcp-gateway/tls.crt ] || [ ! -e certificates/modules/mcp-gateway/tls.crt ]; then
  ./generate-certificates.sh
fi
