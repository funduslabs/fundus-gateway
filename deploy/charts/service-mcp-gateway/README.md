# Helm chart service-mcp-gateway

The backend of the MCP Gateway on Kubernetes: the image `service-mcp-gateway`
with several replicas, its own `fundus.config.yaml` and its certificate of
the platform's internal authority for mutual TLS. Only the platform and its
gateway reach it. It is normally installed through the umbrella chart
[`fundus-mcp-gateway`](../fundus-mcp-gateway/README.md), which adds the
platform, the console module, the generated Secret of an evaluation install
and the checks that span the charts. Its values then go under
`service-mcp-gateway`.

| Resource                                             | What it is                                                                                                                         |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Deployment `<release>-service-mcp-gateway`           | the gateway, 2 replicas on different nodes, probes on `/api/mcp-gateway/v1/health/live` and `…/health/ready`                       |
| Service `<release>-service-mcp-gateway`              | port `http` (3000), the product's origin; ClusterIP, reached by the platform and its gateway                                       |
| Service `…-metrics`                                  | ClusterIP, port `metrics` (9464)                                                                                                   |
| ConfigMap `<release>-service-mcp-gateway-config`     | the gateway's `fundus.config.yaml`, with the section `products.mcp-gateway` only ([Configuration](#configuration))                 |
| Certificate (with `tls.enabled`)                     | the gateway's certificate of the internal authority (cert-manager), unless `tls.existingSecret`                                    |
| NetworkPolicy                                        | the pods of the platform and its gateway only on `http`; `networkPolicy.metricsFrom` on `metrics`                                  |
| NetworkPolicy `<release>-service-mcp-gateway-egress` | the gateway reaches DNS, the platform, the way out of its gateway, `networkPolicy.bundledServices` and `networkPolicy.egress` only |
| PodDisruptionBudget                                  | one replica unavailable at a time                                                                                                  |
| ServiceAccount                                       | no token is mounted                                                                                                                |
| ServiceMonitor (optional)                            | scrapes `/metrics` (Prometheus Operator)                                                                                           |
| Pod of `helm test`                                   | the Service is ready and refuses a caller without a credential                                                                     |

## Configuration

The gateway reads only the section `products.mcp-gateway` of
`fundus.config.yaml`. This chart renders that file into its own ConfigMap
and mounts it at `/etc/fundus/fundus.config.yaml`. The section is what the
chart derives, with `config` merged over it (`{{ … }}` in values is
rendered):

- the secrets as references to the variables of the Deployment
  (`platform.clientSecret`, `platform.webhookSecret`, `database.*`,
  `valkey.url`, `audit.erasureJournal.*`; [Secrets](#secrets)),
- `keyManagement`: the key file `master-key-k1` of the Secret,
- with `tls.enabled`: `http.tls` (the mounted files) and
  `platform.internalUrl`, `https://<release>-service-platform:3000`,
- `wayOut.url`: the way out of the platform's gateway in the same release,
  `<scheme>://<release>-service-gateway-way-out:3001`,
- with `metrics.enabled`: `telemetry.prometheus`,
  `{ host: 0.0.0.0, port: <metrics.port> }`.

So `config` needs only `platform.baseUrl`, the tenant's public address
([Platform address](../fundus-mcp-gateway/README.md#platform-address)), and
the settings you change. The
[service README](../../../apps/service-mcp-gateway/README.md#configuration)
describes every key.

The Deployment's pod template carries `checksum/config`, a checksum of the
rendered section. A `helm upgrade` that changes the section rolls the
replicas; no manual restart is needed.

Before anything is installed, the chart checks the section: its secrets are
references to variables the Deployment sets (or `extraEnv` adds),
`platform.baseUrl` is set, `http.tls` and `platform.internalUrl` agree with
`tls.enabled` (which must match `global.fundus.mtls.enabled`), and
`telemetry.prometheus` matches `metrics`. The Deployment sets only the
Secret's variables the section references, so a secret taken from a file
needs no key in the Secret.

Upstream MCP servers and their authorization servers are reached only
through the way out of the platform's gateway. The egress NetworkPolicy lets
the gateway reach nothing else outside the release: list an external
PostgreSQL, Valkey, secret provider or OTLP collector in
`networkPolicy.egress`, and `networkPolicy.dnsTo` where your cluster's DNS is
not `kube-dns` in `kube-system`. `networkPolicy.bundledServices` names the
bundled services of `fundus-platform` in the same release that the gateway
connects to (evaluation: `postgresql`, `valkey`). It is enforced where the
network plugin supports NetworkPolicy.

## Mutual TLS

The platform and its gateway, `service-gateway`, reach every product over
mutual TLS only. With `tls.enabled` (the default, like the platform's
`global.fundus.mtls.enabled`, which it must match) the gateway serves only
HTTPS with its certificate of the platform's internal authority, mounted at
`/etc/fundus-tls`, and answers no request without a client certificate of
that authority, except its health checks (the probes switch to
`scheme: HTTPS`) and the platform's deliveries of its events, which are
signed. It presents the same certificate at the platform's internal
address.

- **The certificate.** A cert-manager Certificate `<fullname>-tls` for the
  Service's names, for server and client, from `tls.issuerRef` (default:
  `global.fundus.mtls.issuerRef`, the Issuer
  `<release>-fundus-platform-internal` that `fundus-platform` creates),
  valid for `tls.duration` and renewed with a new key `tls.renewBefore`
  before its end; the gateway reads a renewal without a restart. Or
  `tls.existingSecret`, a Secret with `tls.crt`, `tls.key` and `ca.crt` that
  you issue yourself.
- **The platform's gateway.** `service-gateway` forwards every request of a
  client for the gateway's paths to this chart's Service, with its
  certificate of the same issuer; the NetworkPolicy admits its pods
  (`networkPolicy.gatewayPodLabels`, those of the release when empty). The
  gateway's pods carry `app.kubernetes.io/part-of: fundus`, which the
  platform's NetworkPolicy lets in.

## Secrets

The chart never takes a secret value in its values: the section holds
references, filled from the Secret that `secrets.existingSecret` names
(templated). It has these keys:

| Key                      | Value                                                                                                                       |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| `platform-client-secret` | the secret of the gateway's service account (`openssl rand -hex 32`); the platform's registration names the same value      |
| `webhook-secret`         | signs the platform's deliveries (`echo "whsec_$(openssl rand -base64 32)"`); the internal subscriber names it               |
| `database-url`           | `postgres://mcp_gateway_app:<password>@<host>:5432/fundus`: the application role                                            |
| `database-owner-url`     | `postgres://mcp_gateway_owner:<password>@<host>:5432/fundus`: the migration role                                            |
| `valkey-url`             | `redis://mcp-gateway:<password>@<host>:6379`: the gateway's ACL user in the installation's Valkey                           |
| `journal-url`            | `postgres://mcp_gateway_journal_app:<password>@<host>:5432/mcp_gateway_journal`: the erasure journal, a database of its own |
| `journal-owner-url`      | `postgres://mcp_gateway_journal_owner:<password>@<host>:5432/mcp_gateway_journal`: creates its schema at start              |
| `master-key-k1`          | the master key of the stored secrets and pseudonym keys (`openssl rand -base64 32`), mounted as a file; back it up          |

Only the keys the section references become variables of the container.
The erasure journal must not be the gateway's database, and is kept out of
its backups for at least as long as the longest of them; the gateway
refuses to become ready otherwise.

```bash
kubectl create secret generic fundus-fundus-mcp-gateway-secrets \
  --from-literal=platform-client-secret="$(openssl rand -hex 32)" \
  --from-literal=webhook-secret="whsec_$(openssl rand -base64 32)" \
  --from-literal=database-url='postgres://mcp_gateway_app:…@postgres:5432/fundus' \
  --from-literal=database-owner-url='postgres://mcp_gateway_owner:…@postgres:5432/fundus' \
  --from-literal=valkey-url='redis://mcp-gateway:…@valkey:6379' \
  --from-literal=journal-url='postgres://mcp_gateway_journal_app:…@postgres:5432/mcp_gateway_journal' \
  --from-literal=journal-owner-url='postgres://mcp_gateway_journal_owner:…@postgres:5432/mcp_gateway_journal' \
  --from-literal=master-key-k1="$(openssl rand -base64 32)"
```

**Master key.** `keyManagement` of the section names the master key files
below `/var/run/secrets/fundus-mcp-gateway/master-keys/`; the chart mounts
each from the Secret's key of the same name (`master-key-k1` by default).
Back it up like the database. To rotate it without downtime, add
`master-key-k2` to the Secret and
`k2: /var/run/secrets/fundus-mcp-gateway/master-keys/master-key-k2` to
`config.keyManagement.keys`, roll out, then set `active: k2` and roll out
again: the replicas wrap every data key with `k2` when they start, and `k1`
can go once that is logged ("data keys wrapped with the active master
key"). With OpenBao or HashiCorp Vault instead, set `keyManagement` to
`type: transit` (apps/service-mcp-gateway/README.md, "Stored secrets").

**Vault and Azure Key Vault.** Any secret of the section can instead be a
file: `${file:/path}`, with a volume from the Secrets Store CSI driver
(HashiCorp Vault, Azure Key Vault) in `extraVolumes` and `extraVolumeMounts`,
or written by the Vault Agent injector (its annotations in
`podAnnotations`). Further variables come in through `extraEnv`
(`valueFrom.secretKeyRef`) or `extraEnvFrom`.

## External services

| Service    | Needs                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PostgreSQL | The platform's database `fundus` (or one of its own) with the migration role `mcp_gateway_owner` (may create schemas: `grant create on database fundus`) and the application role `mcp_gateway_app` (no `BYPASSRLS`), as [`deploy/postgres/init/20-mcp-gateway.sh`](../../postgres/init/20-mcp-gateway.sh) creates them. The gateway creates its schema `mcp_gateway`, migrates it and grants `mcp_gateway_app` its rights. |
| Valkey     | The installation's one Valkey (or Redis), with an ACL user `mcp-gateway` that reaches only keys `mcp-gateway:*` ([Valkey](../fundus-mcp-gateway/README.md#valkey)): the `Idempotency-Key` records of every replica, kept for `durations.idempotencyRetention`. The gateway prefixes every key with `mcp-gateway:`.                                                                                                          |

## Values

| Key                                              | Default                                             | Description                                                                                                                                                                                              |
| ------------------------------------------------ | --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `nameOverride`, `fullnameOverride`               | `""`                                                | Resource names; `<release>-service-mcp-gateway` by default                                                                                                                                               |
| `image.repository`                               | `ghcr.io/funduslabs/service-mcp-gateway`            | Image of service-mcp-gateway                                                                                                                                                                             |
| `image.tag`                                      | the chart's `appVersion`                            | Image tag                                                                                                                                                                                                |
| `image.digest`                                   | `""`                                                | `sha256:…`; pulls by digest when set                                                                                                                                                                     |
| `image.pullPolicy`                               | `IfNotPresent`                                      |                                                                                                                                                                                                          |
| `imagePullSecrets`                               | `[]`                                                | Pull secret for ghcr.io while the image is private                                                                                                                                                       |
| `replicaCount`                                   | `2`                                                 | Gateway replicas                                                                                                                                                                                         |
| `secrets.existingSecret`                         | `""` (required)                                     | Secret with the gateway's secrets, templated ([Secrets](#secrets))                                                                                                                                       |
| `waitForDatabase.enabled`, `.image`              | `false`, `postgres:18.7-alpine`                     | Evaluation: an init container waits until the gateway's roles exist                                                                                                                                      |
| `extraEnv`, `extraEnvFrom`                       | `[]`                                                | Extra environment of the gateway containers                                                                                                                                                              |
| `extraVolumes`, `extraVolumeMounts`              | `[]`                                                | Extra volumes, e.g. secrets as files                                                                                                                                                                     |
| `service.port`                                   | `3000`                                              | Port of the Service (always ClusterIP)                                                                                                                                                                   |
| `tls.enabled`                                    | `true`                                              | Mutual TLS with the platform's internal authority; must match `global.fundus.mtls.enabled`                                                                                                               |
| `tls.existingSecret`                             | `""`                                                | A Secret with `tls.crt`, `tls.key`, `ca.crt` instead of a cert-manager Certificate                                                                                                                       |
| `tls.issuerRef`                                  | `{}`: `global.fundus.mtls.issuerRef`                | The cert-manager issuer of the internal authority                                                                                                                                                        |
| `tls.duration`, `tls.renewBefore`                | `2160h`, `720h`                                     | Validity of the certificate and the renewal before its end                                                                                                                                               |
| `metrics.enabled`, `metrics.port`                | `true`, `9464`                                      | `/metrics` on its own port and ClusterIP Service, without authentication                                                                                                                                 |
| `metrics.serviceMonitor.enabled`                 | `false`                                             | A ServiceMonitor; `interval` (`30s`) and `labels`                                                                                                                                                        |
| `podDisruptionBudget.enabled`, `.maxUnavailable` | `true`, `1`                                         |                                                                                                                                                                                                          |
| `podAntiAffinity`                                | `soft`                                              | Replicas on different nodes: `soft`, `hard` or `none`; `affinity` replaces it                                                                                                                            |
| `serviceAccount.create`, `.name`, `.annotations` | `true`, `""`, `{}`                                  | No token is mounted                                                                                                                                                                                      |
| `podAnnotations`, `podLabels`                    | `{}`                                                | E.g. a Vault Agent injector's annotations                                                                                                                                                                |
| `podSecurityContext`, `securityContext`          | uid 1000, read-only root, no caps                   | Restricted pod security profile                                                                                                                                                                          |
| `resources`                                      | requests 100m / 256Mi, limit 512Mi                  |                                                                                                                                                                                                          |
| `startupProbe`, `livenessProbe`                  | `/api/mcp-gateway/v1/health/live`                   |                                                                                                                                                                                                          |
| `readinessProbe`                                 | `/api/mcp-gateway/v1/health/ready`                  | Ready once migrated and connected to PostgreSQL and Valkey                                                                                                                                               |
| `nodeSelector`, `tolerations`, `affinity`        | `{}`, `[]`, `{}`                                    |                                                                                                                                                                                                          |
| `priorityClassName`                              | `""`                                                |                                                                                                                                                                                                          |
| `terminationGracePeriodSeconds`                  | `30`                                                |                                                                                                                                                                                                          |
| `networkPolicy.enabled`                          | `true`                                              | Only the platform and its gateway reach the gateway                                                                                                                                                      |
| `networkPolicy.platformPodLabels`                | `{}`                                                | The platform's pod labels; those of the release's `service-platform` when empty                                                                                                                          |
| `networkPolicy.gatewayPodLabels`                 | `{}`                                                | The pod labels of the platform's gateway; those of the release's `service-gateway` when empty                                                                                                            |
| `networkPolicy.metricsFrom`                      | `[]`                                                | NetworkPolicy peers that may scrape `/metrics`; nobody when empty                                                                                                                                        |
| `networkPolicy.bundledServices`                  | `[]`                                                | Bundled services of `fundus-platform` in the release the gateway connects to: `postgresql`, `valkey`                                                                                                     |
| `networkPolicy.dnsTo`                            | the pods `k8s-app: kube-dns` of `kube-system`       | Where the gateway resolves names (port 53)                                                                                                                                                               |
| `networkPolicy.egress`                           | `[]`                                                | Further egress rules: an external PostgreSQL, Valkey, secret provider or OTLP collector. MCP servers and their authorization servers are never listed here: the gateway reaches them through the way out |
| `config`                                         | `logLevel: info`, `platform.baseUrl: ""` (required) | The section `products.mcp-gateway`, over what the chart derives ([Configuration](#configuration))                                                                                                        |
| `global.fundus.mtls`                             | on, the Issuer `<release>-fundus-platform-internal` | Read like every chart of the platform; the umbrella chart passes the platform's                                                                                                                          |

`values.schema.json` checks the values; the gateway checks its section of
`fundus.config.yaml` itself when it starts.
