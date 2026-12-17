#!/bin/sh
# Writes a values file of the chart's smoke test that makes the platform
# trust the pods of its gateway (platform-gateway.yaml) as proxies: the
# platform takes the scheme of a request, and with it the tenant's issuer,
# from `X-Forwarded-Proto` of a trusted proxy only, and its
# `http.trustedProxies` takes exact addresses. The pods must be running;
# run it again after they were replaced. Argument: the file to write.
# KUBECTL_NAMESPACE sets the namespace.
set -eu

file=${1:?the values file to write}
namespace=${KUBECTL_NAMESPACE:-default}
addresses=$(kubectl --namespace "$namespace" get pods -l app.kubernetes.io/name=fundus-gateway \
  --field-selector=status.phase=Running -o jsonpath='{range .items[*]}{.status.podIP}{"\n"}{end}')
[ -n "$addresses" ] || {
  echo "No running pod of the platform's gateway." >&2
  exit 1
}
{
  echo "fundus-platform:"
  echo "  config:"
  echo "    platform:"
  echo "      http:"
  echo "        trustedProxies:"
  for address in $addresses; do echo "          - $address"; done
} > "$file"
echo "The platform trusts the platform's gateway at $(echo "$addresses" | tr '\n' ' ')"
