# Helm chart fundus-mcp-gateway

The MCP Gateway on Kubernetes: the image `fundus-mcp-gateway`
([ADR 0007](../../../docs/decisions/0007-gateway-image-and-open-source-bundle.md))
with several replicas, registered as a product of the platform chart
`fundus-platform`, which it depends on (ADR G-0011 §2.3; the platform chart's
ADR 0019 in `fundusstack`). Decisions:
[ADR 0018](../../../docs/decisions/0018-helm-chart.md).

| Resource                                  | What it is                                                                                       |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Deployment `<release>-fundus-mcp-gateway` | service-mcp-gateway, 2 replicas on different nodes, probes on `/health/live` and `/health/ready` |
| Service `<release>-fundus-mcp-gateway`    | port `http` (3000), the product's origin; ClusterIP, reached by the platform only                |
| Service `…-replicas`                      | headless: every replica's address, protected from upstream requests                              |
| Service `…-platform-replicas`             | headless: every platform replica's address, protected the same way                               |
| Service `…-metrics`                       | ClusterIP, port `metrics` (9464)                                                                 |
| NetworkPolicy                             | the platform's pods only on `http`; `networkPolicy.metricsFrom` only on `metrics`                |
| PodDisruptionBudget                       | one replica unavailable at a time                                                                |
| ServiceMonitor (optional)                 | scrapes `/metrics` (Prometheus Operator)                                                         |
| The `fundus-platform` chart               | the platform, with the gateway in `platform.products` and its section in `fundus.config.yaml`    |
| Evaluation only (optional)                | `…-valkey`, a generated Secret, a Job that creates the gateway's database roles                  |

Needs Kubernetes 1.29 or later and Helm 3.8 or later (OCI charts), or Helm 4.
Release names have at most 49 characters (the ConfigMap
`<release>-fundus-config` of the platform chart keeps its name).

## Install

The charts and images are private until the move to public registries
([ADR G-0015](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0015-interim-github-packages-registry.md)):
log in with a classic personal access token with `read:packages`, and give
the cluster the same token as an image pull secret.

```bash
helm registry login ghcr.io -u <github-user>            # password: the token
kubectl create secret docker-registry ghcr --docker-server=ghcr.io \
  --docker-username=<github-user> --docker-password=<token>
```

**Values are not templated.** The defaults name the resources of the
release `fundus`: the product's `origin`, `secretRef` and the
`protectedHosts` of the gateway's section. For another release name, set
them for yours; the chart fails to render with the expected values when
they do not match.

### Evaluation

Everything in the cluster, with random secrets, one tenant on
`http://fundus.localhost:3000`:

```bash
helm install fundus oci://ghcr.io/funduslabs/charts/fundus-mcp-gateway --version <version> \
  -f evaluation-values.yaml --set 'imagePullSecrets[0].name=ghcr' \
  --set 'fundus-platform.imagePullSecrets[0].name=ghcr' --wait
```

with [`ci/evaluation-values.yaml`](./ci/evaluation-values.yaml) as
`evaluation-values.yaml`. From a checkout, `helm dependency build
deploy/charts/fundus-mcp-gateway` first and then the chart's directory
instead of the OCI reference.

The gateway must reach the platform under the name of the base URL
([Platform address](#platform-address)); on a throwaway cluster such as
kind, [`ci/split-horizon-dns.sh`](./ci/split-horizon-dns.sh) makes the
cluster's DNS answer `fundus.localhost` with the platform's Service. Then:

```bash
kubectl port-forward service/fundus-fundus-platform 3000:3000 &
kubectl port-forward deployment/fundus-fundus-platform-mailpit 8025 &   # its UI listens on loopback only
curl -s http://fundus.localhost:3000/health/ready
```

[`ci/smoke-test.sh`](./ci/smoke-test.sh) checks such an install
([Development](#development)).

The generated Secrets of both charts and PostgreSQL's volume belong
together and outlive `helm uninstall`; to start over, delete all three:

```bash
helm uninstall fundus
kubectl delete secret fundus-fundus-mcp-gateway-secrets fundus-fundus-platform-secrets
kubectl delete pvc data-fundus-fundus-platform-postgresql-0
```

The bundled services are single instances without high availability or
backups. The gateway's Valkey keeps nothing on disk: after its restart, a
request retried with the same `Idempotency-Key` runs again.

### Production

Bring [external services](#external-services), the platform's Secret (the
platform chart's README, "Secrets") and the gateway's
[Secret](#secrets), then install with your values;
[`ci/production-values.yaml`](./ci/production-values.yaml) is a fuller
example (`multi` mode, an Ingress, OTLP, a secret file from a CSI driver).

```yaml
# values.yaml
imagePullSecrets: [{ name: ghcr }]
replicaCount: 3
secrets:
  existingSecret: fundus-mcp-gateway
networkPolicy:
  metricsFrom:
    - namespaceSelector:
        matchLabels: { kubernetes.io/metadata.name: monitoring }
fundus-platform:
  imagePullSecrets: [{ name: ghcr }]
  secrets:
    existingSecret: fundus-platform
  ingress:
    enabled: true
    className: nginx
    tls: { enabled: true, secretName: fundus-tls }
  config:
    platform:
      baseUrl: https://fundus.example.com
      operators: [operator@example.com]
      spiceDb:
        url: http://spicedb.authz.svc:8443
      mail:
        from: Fundus <no-reply@example.com>
        smtp: { host: smtp.example.com }
    sections:
      products:
        mcp-gateway:
          platform:
            baseUrl: https://fundus.example.com
          upstream:
            protectedHosts: # every Service of the release, and SpiceDB
              - kubernetes.default.svc
              - spicedb.authz.svc
              - fundus-fundus-platform
              - fundus-fundus-platform-metrics
              - fundus-fundus-mcp-gateway
              - fundus-fundus-mcp-gateway-replicas
              - fundus-fundus-mcp-gateway-platform-replicas
              - fundus-fundus-mcp-gateway-metrics
```

```bash
helm install fundus oci://ghcr.io/funduslabs/charts/fundus-mcp-gateway --version <version> -f values.yaml --wait
```

**Several products.** An installation has one `fundus-platform`. A bundle
chart of several products depends on `fundus-platform` and on this chart
with `fundus-platform.enabled: false`, and registers the gateway under its
own `fundus-platform.products` and `config.sections.products` as below. This
chart then mounts `<release>-fundus-config` and cannot check the gateway's
section, sets every variable of its Secret, and rolls its replicas on a
changed configuration only through `configChecksum`, which the bundle sets
(e.g. to a checksum of its platform values); `secrets.generate` needs this
chart's `fundus-platform`.

## First run

As for the compose bundle ([deploy/README.md](../../README.md#first-run)):
an operator creates the tenant against the base URL, invites its owner, and
the owner acquires the MCP Gateway (plan `self-hosted`). Until the tenant
exists, the platform answers `404` for the gateway's paths; afterwards
`helm test <release>` checks that the gateway's MCP endpoint answers `401`
through the platform with its sign-in challenge.

## Configuration

`fundus.config.yaml` ([ADR G-0011](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0011-reference-architecture.md)
§3) is one file per installation, rendered by the platform chart into the
ConfigMap `<release>-fundus-config` and mounted read-only into every
platform and gateway replica (`/etc/fundus/fundus.config.yaml`). This chart
fills two parts of the platform chart's values:

- **`fundus-platform.products.mcp-gateway`**, the registration
  (`platform.products`): `origin` (this chart's Service), `secretRef` (the
  gateway's client credentials, the same value as its
  `platform-client-secret`), `plans` (`self-hosted`), and optional
  `webhooks` (subscribers of the platform's events, each with a `secretRef`;
  the gateway subscribes to none yet).
- **`fundus-platform.config.sections.products.mcp-gateway`**, the gateway's
  section, which the
  [service README](../../../apps/service-mcp-gateway/README.md#configuration)
  describes in full. The defaults reference the variables of the gateway's
  Deployment and open the Prometheus endpoint; set at least
  `platform.baseUrl`.

When this chart's `fundus-platform` is on, the chart checks the section
before anything is installed: its secrets are references to variables the
Deployment sets (or `extraEnv` adds), `platform.tenancy` and (in `single`
mode) `platform.baseUrl` are the platform's, `telemetry.prometheus` is
`{ host: 0.0.0.0, port: <metrics.port> }`, the `origin` and `secretRef` of
the registration fit this release, and `upstream.protectedHosts` names
every Service of the release (and an external SpiceDB) but no Service the
release does not have: the gateway refuses upstream calls until every
protected host resolves. The Deployment sets only the Secret's variables
the section references, so a secret taken from a file needs no key in the
Secret. A changed configuration rolls the replicas of both charts.

| Key of the gateway's section                                  | Default                                                                    | What it is                                                                                                                                          |
| ------------------------------------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `platform.tenancy`                                            | `single`                                                                   | The platform's `tenancy.mode`                                                                                                                       |
| `platform.baseUrl`                                            | (required)                                                                 | The platform's `baseUrl` (`single`) or base host (`multi`); the issuer of product JWTs                                                              |
| `platform.url`                                                | unset                                                                      | Where the JWKS and API are reached, if not at `baseUrl` ([Platform address](#platform-address))                                                     |
| `platform.clientSecret`                                       | `${env:MCP_GATEWAY_PLATFORM_SECRET}`                                       | From the Secret's `platform-client-secret`                                                                                                          |
| `database.url`, `database.ownerUrl`                           | `${env:MCP_GATEWAY_DATABASE_URL}`, `${env:MCP_GATEWAY_DATABASE_OWNER_URL}` | The application role and the migration role ([External services](#external-services))                                                               |
| `database.poolSize`, `database.exportPoolSize`                | `10`, `2`                                                                  | Connections of the application role per replica: for calls, and for audit exports (each holds one while it downloads, ADR 0030)                     |
| `valkey.url`                                                  | `${env:MCP_GATEWAY_VALKEY_URL}`                                            | Shared by every replica                                                                                                                             |
| `durations`                                                   | `readinessTimeout: 2s`, `idempotencyRetention: 24h`                        | Written like `5s`, `10m`, `24h`                                                                                                                     |
| `outbox`                                                      | see the service README                                                     | Delivery of events and relationship changes to the platform                                                                                         |
| `upstream.protectedHosts`                                     | the release `fundus`'s Services and `kubernetes.default.svc`               | Hosts upstream MCP servers never reach; add SpiceDB and any other internal service                                                                  |
| `upstream.allowHttp`, `upstream.allowLoopback`                | `false`                                                                    | `http` upstream URLs; loopback (development only)                                                                                                   |
| `upstream.timeout`, `upstream.maxTimeout`                     | `60s`                                                                      | Per upstream request; the most a server may be given                                                                                                |
| `upstream.responseSizeLimit`, `upstream.maxResponseSizeLimit` | 10 MiB                                                                     | Per upstream answer                                                                                                                                 |
| `upstream.nat64Prefixes`                                      | `[]`                                                                       | The network's NAT64 `/96` prefixes                                                                                                                  |
| `upstream.discoveryTimeout`                                   | `25s`                                                                      | Tool discovery when a server is registered or its URL changes; below the platform proxy's timeout                                                   |
| `definitionChecks`                                            | `interval: 5m`, `poll: 10s`, `lease: 2m`, `batchSize: 10`                  | The periodic check of pinned tool definitions                                                                                                       |
| `mcp`                                                         | `requestBodyLimit: 1048576`, `streamHeartbeat: 15s`                        | The MCP endpoint `/mcp/{virtualServer}`                                                                                                             |
| `audit.pseudonymKeys`, `audit.erasureJournal`                 | from the Secret's `pseudonym-key-v1`, `journal-url`, `journal-owner-url`   | The audit log's pseudonym keys (one entry per tenant with `multi`) and erasure journal ([Secrets](#secrets))                                        |
| `connections.encryptionKeys`                                  | unset: nobody can connect an account                                       | The key ring of people's tokens (ADR 0025): `active` and `keys`, each `${env:NAME}` of a Secret's key (`openssl rand -base64 32`) set in `extraEnv` |
| `connections.allowedHosts`                                    | unset: any host that is not internal                                       | The only authorization servers people connect at, e.g. `auth.atlassian.com` (ADR 0025 §11)                                                          |
| `templates.files`                                             | `[]`                                                                       | JSON files with the installation's own catalog templates; mount them with `extraVolumes`                                                            |
| `secrets.static`                                              | `[]`                                                                       | Secret references of server credentials answered from configuration (ADR 0019); values as `${env:NAME}` with `extraEnv`, `tenantIds` with `multi`   |
| `secrets.vault`                                               | unset                                                                      | HashiCorp Vault for `vault://` references and dynamic secrets (ADR 0029); login credentials as `${env:NAME}` or `${file:…}`                         |
| `secrets.azureKeyVault`                                       | unset                                                                      | Azure Key Vault for `azkv://` references (ADR 0029); workload identity fits AKS                                                                     |
| `telemetry.prometheus`                                        | `{ host: 0.0.0.0, port: 9464 }`                                            | Must match `metrics`                                                                                                                                |
| `telemetry.otlp`                                              | unset                                                                      | OTLP export; header secrets as `${env:NAME}` with `extraEnv`                                                                                        |
| `http.trustedProxies`, `logLevel`                             | `[]`, `info`                                                               |                                                                                                                                                     |

Upstream MCP servers are reached on any address but loopback, link-local
(cloud metadata) and the protected hosts: private networks stay reachable,
and restricting them is the job of the cluster's egress policies.

### Platform address

The platform serves its JWKS and API only under the name of its base URL
(and tenant hosts), and the gateway needs them to verify every request it
receives. In production that is usually the public name
behind the Ingress, which pods resolve like anyone else. Where pods cannot
reach that name (a private DNS zone, `*.localhost`), make the cluster's DNS
answer it with the platform's Service (split-horizon DNS, as
`ci/split-horizon-dns.sh` does for CoreDNS), or set `platform.url` to an
address that reaches the platform under that name.

## Secrets

The chart never takes a secret value in its values: the gateway's section
holds references, filled from Secrets. `secrets.existingSecret` names a
Secret with these keys:

| Key                      | Value                                                                                                                          |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `platform-client-secret` | the gateway's client credentials at the platform (`openssl rand -hex 32`); the registration's `secretRef` names the same value |
| `database-url`           | `postgres://mcp_gateway_app:<password>@<host>:5432/fundus`: the application role                                               |
| `database-owner-url`     | `postgres://mcp_gateway_owner:<password>@<host>:5432/fundus`: the migration role                                               |
| `valkey-url`             | `redis://[user:password@]<host>:6379[/db]`                                                                                     |
| `pseudonym-key-v1`       | the pseudonym key of the audit log (`openssl rand -base64 32`); losing it makes every pseudonym unlinkable, so back it up      |
| `journal-url`            | `postgres://mcp_gateway_journal_app:<password>@<host>:5432/mcp_gateway_journal`: the erasure journal, a database of its own    |
| `journal-owner-url`      | `postgres://mcp_gateway_journal_owner:<password>@<host>:5432/mcp_gateway_journal`: creates its schema at start                 |

The erasure journal must not be the gateway's database, and is kept out of
its backups for at least as long as the longest of them (ADR 0022 §3); the
gateway refuses to become ready otherwise.

```bash
kubectl create secret generic fundus-mcp-gateway \
  --from-literal=platform-client-secret="$(openssl rand -hex 32)" \
  --from-literal=database-url='postgres://mcp_gateway_app:…@postgres:5432/fundus' \
  --from-literal=database-owner-url='postgres://mcp_gateway_owner:…@postgres:5432/fundus' \
  --from-literal=valkey-url='redis://:…@valkey:6379' \
  --from-literal=pseudonym-key-v1="$(openssl rand -base64 32)" \
  --from-literal=journal-url='postgres://mcp_gateway_journal_app:…@postgres:5432/mcp_gateway_journal' \
  --from-literal=journal-owner-url='postgres://mcp_gateway_journal_owner:…@postgres:5432/mcp_gateway_journal'
```

**Vault and Azure Key Vault.** Any secret of the section can instead be a
file: `${file:/path}`, with a volume from the Secrets Store CSI driver
(HashiCorp Vault, Azure Key Vault) in `extraVolumes` and `extraVolumeMounts`,
or written by the Vault Agent injector (its annotations in
`podAnnotations`). Further variables come in through `extraEnv`
(`valueFrom.secretKeyRef`) or `extraEnvFrom`.

`secrets.generate` (evaluation only) creates the Secret with random values
for the platform's bundled PostgreSQL and this chart's Valkey, and a Job
creates the two roles with those passwords. It keeps the values of an
existing Secret, which only `helm install` and `helm upgrade` against the
cluster can read; rendered without the cluster (`helm template`, many
GitOps tools), use `secrets.existingSecret`.

## External services

| Service    | Needs                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PostgreSQL | The platform's database `fundus` (or one of its own) with the migration role `mcp_gateway_owner` (may create schemas: `grant create on database fundus`) and the application role `mcp_gateway_app` (no `BYPASSRLS`), as [`deploy/postgres/init/20-mcp-gateway.sh`](../../postgres/init/20-mcp-gateway.sh) creates them. The gateway creates its schema `mcp_gateway`, migrates it and grants `mcp_gateway_app` its rights. |
| Valkey     | Or Redis, with a password: the `Idempotency-Key` records of every replica, kept for `durations.idempotencyRetention`. Not the platform's (its pub/sub only).                                                                                                                                                                                                                                                                |

## Values

| Key                                                    | Default                                       | Description                                                                                                                                                  |
| ------------------------------------------------------ | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `image.repository`                                     | `ghcr.io/funduslabs/fundus-mcp-gateway`       | Image of service-mcp-gateway                                                                                                                                 |
| `image.tag`                                            | the chart's `appVersion`                      | Image tag                                                                                                                                                    |
| `image.digest`                                         | `""`                                          | `sha256:…`; pulls by digest when set                                                                                                                         |
| `image.pullPolicy`                                     | `IfNotPresent`                                |                                                                                                                                                              |
| `imagePullSecrets`                                     | `[]`                                          | Pull secret for ghcr.io while the image is private                                                                                                           |
| `replicaCount`                                         | `2`                                           | Gateway replicas                                                                                                                                             |
| `secrets.existingSecret`                               | `""`                                          | Secret with the gateway's secrets ([Secrets](#secrets))                                                                                                      |
| `secrets.generate`                                     | `false`                                       | Evaluation: generate it; needs the platform's bundled PostgreSQL and `valkey.enabled`                                                                        |
| `extraEnv`, `extraEnvFrom`                             | `[]`                                          | Extra environment of the gateway containers                                                                                                                  |
| `extraVolumes`, `extraVolumeMounts`                    | `[]`                                          | Extra volumes, e.g. secrets as files                                                                                                                         |
| `service.port`                                         | `3000`                                        | Port of the Service (always ClusterIP)                                                                                                                       |
| `metrics.enabled`, `metrics.port`                      | `true`, `9464`                                | `/metrics` on its own port and ClusterIP Service, without authentication                                                                                     |
| `metrics.serviceMonitor.enabled`                       | `false`                                       | A ServiceMonitor; `interval` (`30s`) and `labels`                                                                                                            |
| `podDisruptionBudget.enabled`, `.maxUnavailable`       | `true`, `1`                                   |                                                                                                                                                              |
| `podAntiAffinity`                                      | `soft`                                        | Replicas on different nodes: `soft`, `hard` or `none`; `affinity` replaces it                                                                                |
| `serviceAccount.create`, `.name`, `.annotations`       | `true`, `""`, `{}`                            | No token is mounted                                                                                                                                          |
| `podAnnotations`, `podLabels`                          | `{}`                                          | E.g. a Vault Agent injector's annotations                                                                                                                    |
| `podSecurityContext`, `securityContext`                | uid 1000, read-only root, no caps             | Restricted pod security profile                                                                                                                              |
| `resources`                                            | requests 100m / 256Mi, limit 512Mi            |                                                                                                                                                              |
| `startupProbe`, `livenessProbe`                        | `/health/live`                                |                                                                                                                                                              |
| `readinessProbe`                                       | `/health/ready`                               | Ready once migrated and connected to PostgreSQL and Valkey                                                                                                   |
| `nodeSelector`, `tolerations`, `affinity`              | `{}`, `[]`, `{}`                              |                                                                                                                                                              |
| `priorityClassName`                                    | `""`                                          |                                                                                                                                                              |
| `terminationGracePeriodSeconds`                        | `30`                                          |                                                                                                                                                              |
| `networkPolicy.enabled`                                | `true`                                        | Only the platform reaches the gateway ([ADR G-0011](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0011-reference-architecture.md) §6.7) |
| `networkPolicy.platformPodLabels`                      | `{}`                                          | The platform's pod labels; derived from `fundus-platform` when empty                                                                                         |
| `networkPolicy.metricsFrom`                            | `[]`                                          | NetworkPolicy peers that may scrape `/metrics`; nobody when empty                                                                                            |
| `valkey.enabled`                                       | `false`                                       | Evaluation: the gateway's own Valkey with a password; `image`, `resources`                                                                                   |
| `databaseInit.image`                                   | `postgres:18.7-alpine`                        | Evaluation: the image of the Job that creates the gateway's roles                                                                                            |
| `fundus-platform.enabled`                              | `true`                                        | The platform chart; `false` in a bundle that has it once                                                                                                     |
| `fundus-platform.products.mcp-gateway`                 | the release `fundus`'s Service, `self-hosted` | The registration ([Configuration](#configuration))                                                                                                           |
| `fundus-platform.config.sections.products.mcp-gateway` | references, Prometheus, protected hosts       | The gateway's section ([Configuration](#configuration))                                                                                                      |
| `fundus-platform.postgresql.clientPodLabels`           | `{}`                                          | Evaluation: the gateway's `app.kubernetes.io/name` and `instance`, so its pods reach PostgreSQL                                                              |
| `fundus-platform.*`                                    |                                               | Every other value of the platform chart                                                                                                                      |

`values.schema.json` checks the values; the gateway checks its section of
`fundus.config.yaml` itself when it starts.

## Development

```bash
helm dependency build deploy/charts/fundus-mcp-gateway
helm lint --strict deploy/charts/fundus-mcp-gateway -f deploy/charts/fundus-mcp-gateway/ci/evaluation-values.yaml
kind create cluster --name fundus
docker build --secret id=npm_token,env=NODE_AUTH_TOKEN -f apps/service-mcp-gateway/Dockerfile -t fundus-mcp-gateway:ci .
docker pull ghcr.io/funduslabs/fundus-platform:<platform chart appVersion>
kind load docker-image fundus-mcp-gateway:ci ghcr.io/funduslabs/fundus-platform:<platform chart appVersion> --name fundus
deploy/charts/fundus-mcp-gateway/ci/split-horizon-dns.sh
helm install fundus deploy/charts/fundus-mcp-gateway -f deploy/charts/fundus-mcp-gateway/ci/evaluation-values.yaml \
  --set image.repository=fundus-mcp-gateway --set image.tag=ci --set image.pullPolicy=Never --wait
deploy/charts/fundus-mcp-gateway/ci/smoke-test.sh fundus
```

The smoke test checks every replica, the NetworkPolicy, the registration
and, after creating the tenant, the MCP endpoint's `401`. With
`FIRST_RUN_SCRIPT` it runs the scripted first run up to a protected tool
call instead of creating the tenant itself (FUN-107; the script's header
lists what it gets). CI runs the same (`.github/workflows/ci.yml`, job
`chart`) with `deploy/first-run.sh`, a stub MCP server and a webhook
receiver (`ci/first-run-fixtures.yaml`, image `deploy/e2e/stub/Dockerfile`,
allowed plain HTTP by `ci/evaluation-values.yaml`). The first run needs a
fresh install, so run it instead of the plain smoke test above, not after
it:

```bash
docker build -f deploy/e2e/stub/Dockerfile -t fundus-first-run-fixtures:ci .
kind load docker-image fundus-first-run-fixtures:ci --name fundus
kubectl apply -f deploy/charts/fundus-mcp-gateway/ci/first-run-fixtures.yaml
kubectl port-forward service/first-run-webhook-receiver 4100:4100 &
FIRST_RUN_SCRIPT="$PWD/deploy/first-run.sh" MCP_SERVER_URL=http://first-run-mcp-stub:4000/mcp \
  WEBHOOK_URL=http://first-run-webhook-receiver:4100/webhook WEBHOOK_INBOX_URL=http://127.0.0.1:4100/deliveries \
  FUNDUS_PSQL="kubectl exec -i fundus-fundus-platform-postgresql-0 -- psql -U postgres -d fundus" \
  deploy/charts/fundus-mcp-gateway/ci/smoke-test.sh fundus
```

The chart's `version` and `appVersion` follow
`apps/service-mcp-gateway/package.json`; `pnpm changeset:version` sets them
(`scripts/syncChartVersion.ts`), and the release workflow pushes the chart
to `oci://ghcr.io/funduslabs/charts` after the image of that version. A
change to the chart is released with the next version of
service-mcp-gateway: add a changeset for `@funduslabs/service-mcp-gateway`.
The platform chart's version is pinned in `Chart.yaml` and `Chart.lock`
(`helm dependency update` after a change), together with the platform
image of the compose bundle.
