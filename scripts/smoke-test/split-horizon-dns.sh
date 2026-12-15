#!/bin/sh
# Lets pods reach the platform under the name of its base URL, which the
# platform requires for its JWKS and API (README: Platform address): adds a
# rewrite of the name to the platform's Service to the cluster's CoreDNS.
# For kind and other throwaway clusters; real installations use their DNS.
# Arguments: the name (default `fundus.localhost`) and the platform's
# Service (default `fundus-fundus-platform`); KUBECTL_NAMESPACE is its
# namespace (default `default`).
set -eu

host=${1:-fundus.localhost}
service=${2:-fundus-fundus-platform}
namespace=${KUBECTL_NAMESPACE:-default}
rule="rewrite name exact $host $service.$namespace.svc.cluster.local answer auto"

corefile=$(kubectl --namespace kube-system get configmap coredns -o jsonpath='{.data.Corefile}')
case "$corefile" in
  *"$rule"*) echo "CoreDNS answers $host already." && exit 0 ;;
esac
# Before `kubernetes`, inside the server block of the cluster domain.
patched=$(printf '%s\n' "$corefile" | awk -v rule="$rule" '/^ *kubernetes / && !done { print "    " rule; done = 1 } { print }')
kubectl --namespace kube-system create configmap coredns --from-literal=Corefile="$patched" \
  --dry-run=client -o yaml | kubectl --namespace kube-system apply -f - > /dev/null
kubectl --namespace kube-system rollout restart deployment coredns > /dev/null
kubectl --namespace kube-system rollout status deployment coredns --timeout 2m
echo "CoreDNS answers $host with $service.$namespace.svc.cluster.local."
