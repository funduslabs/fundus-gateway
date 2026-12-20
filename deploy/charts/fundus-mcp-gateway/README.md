# Helm chart fundus-mcp-gateway

The MCP Gateway on Kubernetes: the image `service-mcp-gateway`
with several replicas, and its console module with the chart
[`module-mcp-gateway`](../module-mcp-gateway/README.md), which this chart
depends on ([Console module](#console-module)). Both are registered as a
product and an internal subscriber of the platform chart `fundus-platform`
0.57.0, which it depends on too, and served over mutual TLS with
certificates of the platform's internal authority ([Mutual TLS](#mutual-tls)). The platform chart runs the
platform's three deployables, each from its published image pinned by
version and digest in this chart's values: `service-platform` 0.57.0,
`service-gateway` 0.57.0, the single entry point in front of the platform
and the gateway, and `app-platform` 0.16.6, the host page.

| Resource                                            | What it is                                                                                                                            |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Deployment `<release>-fundus-mcp-gateway`           | service-mcp-gateway, 2 replicas on different nodes, probes on `/api/mcp-gateway/v1/health/live` and `…/health/ready`                  |
| Service `<release>-fundus-mcp-gateway`              | port `http` (3000), the product's origin; ClusterIP, reached by the platform and its gateway                                          |
| Service `…-replicas`                                | headless: every replica's address, protected from upstream requests                                                                   |
| Service `…-platform-replicas`                       | headless: every platform replica's address, protected the same way                                                                    |
| Service `…-metrics`                                 | ClusterIP, port `metrics` (9464)                                                                                                      |
| Certificate (with `tls.enabled`)                    | the gateway's certificate of the internal authority (cert-manager), unless `tls.existingSecret`                                       |
| NetworkPolicy                                       | the pods of the platform and its gateway only on `http`; `networkPolicy.metricsFrom` on `metrics`                                     |
| NetworkPolicy `<release>-fundus-mcp-gateway-egress` | the gateway reaches DNS, the platform, the way out of its gateway, its Valkey, the bundled PostgreSQL and `networkPolicy.egress` only |
| PodDisruptionBudget                                 | one replica unavailable at a time                                                                                                     |
| ServiceMonitor (optional)                           | scrapes `/metrics` (Prometheus Operator)                                                                                              |
| The `module-mcp-gateway` chart                      | the console module, 2 replicas of static files over mutual TLS ([Console module](#console-module))                                    |
| The `fundus-platform` chart                         | the platform, with the gateway in `products` and `internalSubscribers` and its section                                                |
| (from it) `<release>-service-gateway`               | the platform's gateway: every request of a client passes it, and it forwards the gateway's paths                                      |
| Evaluation only (optional)                          | `…-valkey`, a generated Secret, a Job that creates the gateway's database roles                                                       |

Needs Kubernetes 1.29 or later and Helm 3.8 or later (OCI charts), or Helm 4.
Release names have at most 49 characters (the ConfigMap
`<release>-fundus-config` of the platform chart keeps its name).

## Install

The charts and images are private until the move to public registries:
log in with a classic personal access token with `read:packages`, and give
the cluster the same token as an image pull secret.

```bash
helm registry login ghcr.io -u <github-user>            # password: the token
kubectl create secret docker-registry ghcr --docker-server=ghcr.io \
  --docker-username=<github-user> --docker-password=<token>
```

### Verify the signatures

The images `service-mcp-gateway` and `module-mcp-gateway`, this chart and
`module-mcp-gateway`'s chart are signed by their digests with
[cosign](https://docs.sigstore.dev/cosign/), keyless: the release workflow of
this repository signs with its GitHub OIDC token, so there is no key to
distribute, and the signature is recorded in Sigstore's public transparency
log. Each also carries a SLSA build provenance
(`https://slsa.dev/provenance/v1`), signed the same way, that names the
commit it was built from. Verify both before you install a version, with
cosign 3 logged in to ghcr.io (`cosign login ghcr.io -u <github-user>`, or
`docker login`):

```bash
verify() { # verify <artifact> <version>
  local identity='https://github.com/funduslabs/fundus-mcp-gateway/.github/workflows/release.yml@refs/heads/main'
  local issuer='https://token.actions.githubusercontent.com'
  cosign verify --certificate-identity "$identity" --certificate-oidc-issuer "$issuer" "ghcr.io/funduslabs/$1:$2"
  cosign verify-attestation --type slsaprovenance1 \
    --certificate-identity "$identity" --certificate-oidc-issuer "$issuer" "ghcr.io/funduslabs/$1:$2" > /dev/null
}
verify charts/fundus-mcp-gateway <version>   # the version of service-mcp-gateway
verify service-mcp-gateway <version>
verify charts/module-mcp-gateway <version>   # the version of module-mcp-gateway, which the chart above carries
verify module-mcp-gateway <version>
```

`cosign verify` prints the digest it verified: pin the images to it
(`image.digest`, `module-mcp-gateway.image.digest`) so the cluster runs exactly what was verified. The platform
chart and its images are signed the same way by the release workflow of
`fundusstack` (identity
`https://github.com/funduslabs/fundusstack/.github/workflows/release.yml@refs/heads/main`);
its chart's README describes how to verify them. To enforce the signatures in
the cluster, give an admission controller such as Sigstore's
policy-controller or Kyverno these identities and the issuer. Versions
released before signing began carry no signature.

**Values are not templated.** The defaults name the resources of the
release `fundus`: the product's `origin`, `module` (the Service
`fundus-module-mcp-gateway`), `secretRef`, the internal
subscriber's `url` and `secretRef`, and the `internalUrl` and
`wayOut.url` of the gateway's section. For another release name, set
them for yours; the chart fails to render with the expected values when
they do not match.

**Moving from 0.9 or earlier** (`fundus-platform` 0.15.0): the platform's
values moved under `fundus-platform.service-platform` (`products`,
`internalSubscribers`, `config`, `image`, `replicaCount`, `extraEnv`, …,
also in a bundle chart), `fundus-platform.secrets.existingSecret` is
`global.fundus.secretName`, `fundus-platform.mtls.*` is
`global.fundus.mtls.*` and on by default, `global.fundus.clusterNetworks` is
required, and clients reach `<release>-service-gateway`. `tls.enabled` is on
by default and must match `global.fundus.mtls.enabled`, the platform's
internal address is `https://<release>-service-platform:3000`, and the
gateway's section names the platform's deployables instead of
`<release>-fundus-platform`.

**Moving from 0.13 or earlier**: the gateway calls MCP servers and their
authorization servers only through the way out of the platform's gateway.
Remove `upstream.protectedHosts`, `upstream.allowLoopback`,
`upstream.addressRefresh`, `upstream.nat64Prefixes` and
`connections.allowedHosts` from the gateway's section and set `wayOut.url`
(the default names the release `fundus`). Block further networks in the
way out instead (`fundus-platform.service-gateway.wayOut.blockedNetworks`,
`shouldBlockPrivateNetworks`).

**Moving to the platform 0.57** (from a chart on `fundus-platform` 0.36):
the platform refuses its old keys. Rename `webhooks.allowHttp` to
`webhooks.isHttpAllowed` (and `http.validateResponses`,
`oauth.jwksUri.allowHttp` and `allowPrivateNetworks` to
`shouldValidateResponses`, `isHttpAllowed` and `canReachPrivateNetworks`) in
the platform's section, and the way out's `blockPrivateNetworks` to
`shouldBlockPrivateNetworks`. Request limits are set on the platform's
gateway only: `gateway.rateLimits.perTenant`, `perCredential`, `perClient`
and `services.<slug>` and `gateway.durations.rateLimitWindow` replace
`platform.rateLimits.requestsPerClient`, `platform.durations.rateLimitWindow`
and `products[].rateLimits`. The platform's own health checks are at
`/api/platform/v1/health/live` and `…/ready`.

### Evaluation

Everything in the cluster, with random secrets, mutual TLS and one tenant
on `http://fundus.localhost:3000`, created at the platform's first start.
Mutual TLS needs [cert-manager](https://cert-manager.io):

```bash
helm install cert-manager oci://quay.io/jetstack/charts/cert-manager --version v1.21.3 \
  --namespace cert-manager --create-namespace --set crds.enabled=true --wait
helm install fundus oci://ghcr.io/funduslabs/charts/fundus-mcp-gateway --version <version> \
  -f evaluation-values.yaml --set 'imagePullSecrets[0].name=ghcr' \
  --set 'fundus-platform.service-platform.imagePullSecrets[0].name=ghcr' \
  --set 'fundus-platform.service-gateway.imagePullSecrets[0].name=ghcr' \
  --set 'fundus-platform.app-platform.imagePullSecrets[0].name=ghcr' --wait
kubectl port-forward service/fundus-service-gateway 3000:3000 &
kubectl port-forward deployment/fundus-fundus-platform-mailpit 8025 &   # its UI listens on loopback only
curl -s http://fundus.localhost:3000/health/ready
```

with [`ci/evaluation-values.yaml`](./ci/evaluation-values.yaml) as
`evaluation-values.yaml`. From a checkout, `helm dependency build
deploy/charts/fundus-mcp-gateway` first and then the chart's directory
instead of the OCI reference. Its `global.fundus.clusterNetworks` are kind's
networks, but for the /24 of the first run's webhook receiver; set those of
your cluster.

Every request of a client reaches the platform and the gateway through the
platform's gateway, the Service `fundus-service-gateway`, which an Ingress
of the platform chart (`fundus-platform.ingress`) names in production.

[`scripts/smoke-test/chart.sh`](../../../scripts/smoke-test/chart.sh) checks such an install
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
example (many tenants created by operators, OTLP, a secret file from a CSI
driver).

```yaml
# values.yaml
global:
  fundus:
    secretName: fundus-platform # the platform's Secret
    clusterNetworks: [10.0.0.0/16, 10.96.0.0/12, 192.168.0.0/24] # pods, services, nodes
    mtls:
      issuerRef: { kind: ClusterIssuer, name: fundus-internal }
imagePullSecrets: [{ name: ghcr }]
replicaCount: 3
secrets:
  existingSecret: fundus-mcp-gateway
tls:
  issuerRef: { kind: ClusterIssuer, name: fundus-internal }
module-mcp-gateway:
  imagePullSecrets: [{ name: ghcr }]
networkPolicy:
  metricsFrom:
    - namespaceSelector:
        matchLabels: { kubernetes.io/metadata.name: monitoring }
fundus-platform:
  mtls:
    createAuthority: false
  ingress:
    enabled: true
    className: nginx
    tls: { enabled: true, secretName: fundus-tls }
  service-gateway:
    imagePullSecrets: [{ name: ghcr }]
  app-platform:
    imagePullSecrets: [{ name: ghcr }]
  service-platform:
    imagePullSecrets: [{ name: ghcr }]
    config:
      platform:
        setup:
          address: fundus.example.com
          organisation: Example GmbH
          ownerEmail: owner@example.com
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
```

The defaults register the gateway (`products`, `internalSubscribers`),
name its Secret `fundus-mcp-gateway` in both `secretRef`s, set
`platform.internalUrl` and `http.tls` of its section and give the platform
`NODE_EXTRA_CA_CERTS` ([Mutual TLS](#mutual-tls)).

```bash
helm install fundus oci://ghcr.io/funduslabs/charts/fundus-mcp-gateway --version <version> -f values.yaml --wait
```

**Several products.** An installation has one `fundus-platform`. A bundle
chart of several products depends on `fundus-platform` and on this chart
with `fundus-platform.enabled: false`, and registers the gateway under its
own `fundus-platform.service-platform.products`, `internalSubscribers` and
`config.sections.products` as above. This
chart then mounts `<release>-fundus-config` and cannot check the gateway's
section, sets every variable of its Secret, and rolls its replicas on a
changed configuration only through `configChecksum`, which the bundle sets
(e.g. to a checksum of its platform values); `secrets.generate` needs this
chart's `fundus-platform`.

## First run

As for the compose bundle ([deploy/README.md](../../README.md#first-run)):
with `fundus-platform.service-platform.config.platform.setup` the platform's first start
creates the tenant and invites its owner by mail, and every product listed,
the MCP Gateway among them, is enabled for it; there is no licence. With
operators instead (`operatorAddress`, `baseDomain`, `operators`), an operator
creates tenants and enables the gateway for them. `helm test <release>`
checks that the platform's gateway is ready, and that the gateway's Service
is ready and refuses a caller without a credential (`403` without a client
certificate with `tls.enabled`).

## Configuration

`fundus.config.yaml`
is one file per installation, rendered by the platform chart into the
ConfigMap `<release>-fundus-config` and mounted read-only into every
platform and gateway replica (`/etc/fundus/fundus.config.yaml`). This chart
fills three parts of the values of the platform chart's `service-platform`:

- **`fundus-platform.service-platform.products.mcp-gateway`**, the registration
  (`platform.products`): `origin` (this chart's Service, `https://` with
  `tls.enabled`), `module.url` (the Service of `module-mcp-gateway`,
  `https://<release>-module-mcp-gateway:8080`, its console module) and
  `secretRef` (the secret of the gateway's service account, the same value
  as its `platform-client-secret`).
- **`fundus-platform.service-platform.internalSubscribers.mcp-gateway`**, the platform events
  the gateway handles (`platform.user.*`, `platform.tenant.updated`,
  `platform.tenant.purge_due`, `platform.product.*`), posted to `<origin>/api/mcp-gateway/v1/webhooks/platform`
  and signed with `webhook-secret` of the gateway's Secret.
- **`fundus-platform.service-platform.config.sections.products.mcp-gateway`**,
  the gateway's section, which the
  [service README](../../../apps/service-mcp-gateway/README.md#configuration)
  describes in full. The defaults reference the variables of the gateway's
  Deployment, open the Prometheus endpoint and, for `tls.enabled`, set
  `platform.internalUrl` and `http.tls`; set at least `platform.baseUrl`.

When this chart's `fundus-platform` is on, the chart checks the section
before anything is installed: its secrets are references to variables the
Deployment sets (or `extraEnv` adds), `platform.baseUrl` is the tenant's
address of the platform's `setup` (or on its `baseDomain`), `http.tls` and
`platform.internalUrl` agree with `tls.enabled` (which must match
`global.fundus.mtls.enabled`), `telemetry.prometheus` is
`{ host: 0.0.0.0, port: <metrics.port> }`, the registration and the
internal subscriber fit this release, and `wayOut.url` names the way out of
this release's platform gateway. The Deployment sets only the Secret's variables
the section references, so a secret taken from a file needs no key in the
Secret. A changed configuration rolls the replicas of both charts.

| Key of the gateway's section                                  | Default                                                                    | What it is                                                                                                                                                                                                                                                                          |
| ------------------------------------------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `platform.baseUrl`                                            | (required)                                                                 | The tenant's public address, `<publicScheme>://<setup.address>`, or the base domain's ([Platform address](#platform-address))                                                                                                                                                       |
| `platform.internalUrl`                                        | `https://fundus-service-platform:3000`                                     | With `tls.enabled`: the platform's internal address, `https://<release>-service-platform:<port>` ([Mutual TLS](#mutual-tls))                                                                                                                                                        |
| `platform.url`                                                | unset                                                                      | Without `internalUrl`: where the JWKS and API are reached, if not at `baseUrl`                                                                                                                                                                                                      |
| `platform.clientSecret`, `platform.webhookSecret`             | `${env:MCP_GATEWAY_PLATFORM_SECRET}`, `${env:MCP_GATEWAY_WEBHOOK_SECRET}`  | From the Secret's `platform-client-secret` and `webhook-secret`                                                                                                                                                                                                                     |
| `http.tls`                                                    | the files below `/etc/fundus-tls`                                          | With `tls.enabled` ([Mutual TLS](#mutual-tls))                                                                                                                                                                                                                                      |
| `database.url`, `database.ownerUrl`                           | `${env:MCP_GATEWAY_DATABASE_URL}`, `${env:MCP_GATEWAY_DATABASE_OWNER_URL}` | The application role and the migration role ([External services](#external-services))                                                                                                                                                                                               |
| `database.poolSize`, `database.exportPoolSize`                | `10`, `2`                                                                  | Connections of the application role per replica: for calls, and for audit exports (each holds one while it downloads)                                                                                                                                                               |
| `valkey.url`                                                  | `${env:MCP_GATEWAY_VALKEY_URL}`                                            | Shared by every replica                                                                                                                                                                                                                                                             |
| `durations`                                                   | `readinessTimeout: 2s`, `idempotencyRetention: 24h`                        | Written like `5s`, `10m`, `24h`                                                                                                                                                                                                                                                     |
| `outbox`                                                      | see the service README                                                     | Delivery of events and relationship changes to the platform                                                                                                                                                                                                                         |
| `wayOut.url`                                                  | `https://fundus-service-gateway-way-out:3001`                              | The way out of the platform's gateway, `<scheme>://<release>-service-gateway-way-out:3001`, `https` with `tls.enabled`; every call to an MCP server or its authorization server leaves there                                                                                        |
| `upstream.isHttpAllowed`                                      | `false`                                                                    | `http` upstream URLs (tests only)                                                                                                                                                                                                                                                   |
| `upstream.timeout`, `upstream.maxTimeout`                     | `60s`                                                                      | Per upstream request; the most a server may be given                                                                                                                                                                                                                                |
| `upstream.responseSizeLimit`, `upstream.maxResponseSizeLimit` | 10 MiB                                                                     | Per upstream answer                                                                                                                                                                                                                                                                 |
| `upstream.discoveryTimeout`                                   | `25s`                                                                      | Tool discovery when a server is registered or its URL changes; below the forward timeout of the platform's gateway                                                                                                                                                                  |
| `definitionChecks`                                            | `interval: 5m`, `poll: 10s`, `lease: 2m`, `batchSize: 10`                  | The periodic check of pinned tool definitions                                                                                                                                                                                                                                       |
| `mcp`                                                         | `requestBodyLimit: 1048576`, `streamHeartbeat: 15s`                        | The MCP endpoint `/mcp/{virtualServer}`                                                                                                                                                                                                                                             |
| `audit.erasureJournal`                                        | from the Secret's `journal-url`, `journal-owner-url`                       | The audit log's erasure journal ([Secrets](#secrets)); each tenant's pseudonym key is generated and stored under its data key                                                                                                                                                       |
| `keyManagement`                                               | file `master-key-k1` of the Secret                                         | The master key of the stored secrets: key files ([Secrets](#secrets)) or `type: transit` for OpenBao or HashiCorp Vault                                                                                                                                                             |
| `connections.encryptionKeys`                                  | unset                                                                      | Deprecated: the key ring that encrypted people's tokens before data keys (`keyManagement`); it only decrypts, every start moves its tokens. Set it only while upgrading, in `extraEnv`                                                                                              |
| `templates.files`                                             | `[]`                                                                       | JSON files with the installation's own catalog templates; mount them with `extraVolumes`                                                                                                                                                                                            |
| `secretProvider`                                              | unset                                                                      | The secret provider that resolves the `vault://` references of server credentials: `address` and `timeout` (milliseconds). Unset: the gateway accepts no reference, and the console does not offer it; list the provider in `networkPolicy.egress` when it runs outside the release |
| `telemetry.prometheus`                                        | `{ host: 0.0.0.0, port: 9464 }`                                            | Must match `metrics`                                                                                                                                                                                                                                                                |
| `telemetry.otlp`                                              | unset                                                                      | OTLP export; header secrets as `${env:NAME}` with `extraEnv`                                                                                                                                                                                                                        |
| `http.trustedProxies`, `logLevel`                             | `[]`, `info`                                                               |                                                                                                                                                                                                                                                                                     |

Upstream MCP servers and their authorization servers are reached only
through the way out of the platform's gateway, which refuses loopback,
link-local (cloud metadata), `global.fundus.clusterNetworks` and the networks
of `fundus-platform.service-gateway.wayOut`, and presents the tenant's client
certificate to a server that asks for one. Private networks stay reachable
unless the way out blocks them. The NetworkPolicy `<release>-fundus-mcp-gateway-egress` lets
the gateway reach nothing else outside the release: list an external
PostgreSQL, Valkey, secret provider or OTLP collector in `networkPolicy.egress`, and
`networkPolicy.dnsTo` where your cluster's DNS is not `kube-dns` in
`kube-system`. It is enforced where the network plugin supports
NetworkPolicy.

### Platform address

`platform.baseUrl` is the public address of the tenant, the origin of its
issuer, which signs the JWTs the gateway sends to the platform: with
`setup`, `<publicScheme>://<setup.address>` (`https` unless the platform's
`publicScheme` says otherwise). With `tls.enabled` the gateway calls the
platform at its internal address, `platform.internalUrl`, where the platform
takes the tenant from the JWT, so no pod needs to resolve the public name.
Without it the gateway reaches the platform at `platform.url` (else
`baseUrl`), which must reach the platform under the tenant's name.

## Mutual TLS

The platform and its gateway, `service-gateway`, reach every product over
mutual TLS only. With `tls.enabled` (the default, like the platform's
`global.fundus.mtls.enabled`, which it must match) the
gateway serves only HTTPS with its certificate of the platform's internal
authority, mounted at `/etc/fundus-tls`, and answers no request without a
client certificate of that authority, except its health checks (the probes
switch to `scheme: HTTPS`) and the platform's deliveries of its events,
which are signed. It presents the same certificate at the platform's
internal address (`platform.internalUrl`).

- **The certificate.** A cert-manager Certificate `<fullname>-tls` for the
  Service's names, for server and client, from `tls.issuerRef` (default:
  the platform's `global.fundus.mtls.issuerRef`, the Issuer
  `<release>-fundus-platform-internal` that `fundus-platform` creates),
  valid for `tls.duration` and renewed with a new key `tls.renewBefore`
  before its end; the gateway reads a renewal without a restart. Or
  `tls.existingSecret`, a Secret with `tls.crt`, `tls.key` and `ca.crt`
  that you issue yourself.
- **The platform's deliveries.** The platform posts its events to the
  gateway without a client certificate and checks the gateway's server
  certificate against Node's trusted authorities: the default values set
  `NODE_EXTRA_CA_CERTS=/etc/fundus-tls/ca.crt` in
  `fundus-platform.service-platform.extraEnv`.
- **The platform's gateway.** `service-gateway` of the platform chart
  forwards every request of a client to the platform or, for the gateway's
  paths, to this chart's Service, with its certificate
  of the same issuer (CN `service-gateway`); the NetworkPolicy admits its
  pods (`networkPolicy.gatewayPodLabels`, those of the release when empty).
  The gateway's pods carry `app.kubernetes.io/part-of: fundus`, which the
  platform's NetworkPolicy lets in.

## Console module

The chart [`module-mcp-gateway`](../module-mcp-gateway/README.md) runs the
console module from its own image, `module-mcp-gateway`. That image holds the
module's build and a static file server, and no code of the service. Its
values go under `module-mcp-gateway`. The image's tag defaults to that chart's
`appVersion`, the version of `apps/module-mcp-gateway`, so the console is
released and updated without the service, and the other way round.

- **Mutual TLS.** With `global.fundus.mtls.enabled` it serves only HTTPS with
  a certificate of the same issuer (`global.fundus.mtls.issuerRef`) and
  answers `403` to a client without a certificate of the internal
  authority. Its health checks are the exception.
- **Who reaches it.** Its NetworkPolicy admits only `service-gateway`, the
  platform's module proxy. The product's `module.url` must name its Service,
  `https://<release>-module-mcp-gateway:8080` (the chart fails to render
  otherwise).

## Secrets

The chart never takes a secret value in its values: the gateway's section
holds references, filled from Secrets. `secrets.existingSecret` names a
Secret with these keys:

| Key                      | Value                                                                                                                       |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| `platform-client-secret` | the secret of the gateway's service account (`openssl rand -hex 32`); the registration's `secretRef` names the same value   |
| `webhook-secret`         | signs the platform's deliveries (`echo "whsec_$(openssl rand -base64 32)"`); the internal subscriber's `secretRef` names it |
| `database-url`           | `postgres://mcp_gateway_app:<password>@<host>:5432/fundus`: the application role                                            |
| `database-owner-url`     | `postgres://mcp_gateway_owner:<password>@<host>:5432/fundus`: the migration role                                            |
| `valkey-url`             | `redis://[user:password@]<host>:6379[/db]`                                                                                  |
| `journal-url`            | `postgres://mcp_gateway_journal_app:<password>@<host>:5432/mcp_gateway_journal`: the erasure journal, a database of its own |
| `journal-owner-url`      | `postgres://mcp_gateway_journal_owner:<password>@<host>:5432/mcp_gateway_journal`: creates its schema at start              |
| `master-key-k1`          | the master key of the stored secrets and pseudonym keys (`openssl rand -base64 32`), mounted as a file; back it up          |

The erasure journal must not be the gateway's database, and is kept out of
its backups for at least as long as the longest of them; the
gateway refuses to become ready otherwise.

```bash
kubectl create secret generic fundus-mcp-gateway \
  --from-literal=platform-client-secret="$(openssl rand -hex 32)" \
  --from-literal=webhook-secret="whsec_$(openssl rand -base64 32)" \
  --from-literal=database-url='postgres://mcp_gateway_app:…@postgres:5432/fundus' \
  --from-literal=database-owner-url='postgres://mcp_gateway_owner:…@postgres:5432/fundus' \
  --from-literal=valkey-url='redis://:…@valkey:6379' \
  --from-literal=journal-url='postgres://mcp_gateway_journal_app:…@postgres:5432/mcp_gateway_journal' \
  --from-literal=journal-owner-url='postgres://mcp_gateway_journal_owner:…@postgres:5432/mcp_gateway_journal' \
  --from-literal=master-key-k1="$(openssl rand -base64 32)"
```

**Master key.** `keyManagement` of the section names the master key files
below `/var/run/secrets/fundus-mcp-gateway/master-keys/`; the chart mounts
each from the Secret's key of the same name (`master-key-k1` by default) and
generates `master-key-k1` with `secrets.generate`. Back it up like the
database. To rotate it without downtime, add `master-key-k2` to the Secret
and `k2: /var/run/secrets/fundus-mcp-gateway/master-keys/master-key-k2` to
`keyManagement.keys`, roll out, then set `active: k2` and roll out again:
the replicas wrap every data key with `k2` when they start, and `k1` can go
once that is logged ("data keys wrapped with the active master key"). With
OpenBao or HashiCorp Vault instead, set `keyManagement` to `type: transit`
(apps/service-mcp-gateway/README.md, "Stored secrets").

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

| Key                                                                           | Default                                       | Description                                                                                                                                                                                                             |
| ----------------------------------------------------------------------------- | --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `image.repository`                                                            | `ghcr.io/funduslabs/service-mcp-gateway`      | Image of service-mcp-gateway                                                                                                                                                                                            |
| `image.tag`                                                                   | the chart's `appVersion`                      | Image tag                                                                                                                                                                                                               |
| `image.digest`                                                                | `""`                                          | `sha256:…`; pulls by digest when set                                                                                                                                                                                    |
| `image.pullPolicy`                                                            | `IfNotPresent`                                |                                                                                                                                                                                                                         |
| `imagePullSecrets`                                                            | `[]`                                          | Pull secret for ghcr.io while the image is private                                                                                                                                                                      |
| `replicaCount`                                                                | `2`                                           | Gateway replicas                                                                                                                                                                                                        |
| `secrets.existingSecret`                                                      | `""`                                          | Secret with the gateway's secrets ([Secrets](#secrets))                                                                                                                                                                 |
| `secrets.generate`                                                            | `false`                                       | Evaluation: generate it; needs the platform's bundled PostgreSQL and `valkey.enabled`                                                                                                                                   |
| `extraEnv`, `extraEnvFrom`                                                    | `[]`                                          | Extra environment of the gateway containers                                                                                                                                                                             |
| `extraVolumes`, `extraVolumeMounts`                                           | `[]`                                          | Extra volumes, e.g. secrets as files                                                                                                                                                                                    |
| `service.port`                                                                | `3000`                                        | Port of the Service (always ClusterIP)                                                                                                                                                                                  |
| `tls.enabled`                                                                 | `true`                                        | Mutual TLS with the platform's internal authority; must match `global.fundus.mtls.enabled`                                                                                                                              |
| `tls.existingSecret`                                                          | `""`                                          | A Secret with `tls.crt`, `tls.key`, `ca.crt` instead of a cert-manager Certificate                                                                                                                                      |
| `tls.issuerRef`                                                               | `{}`: `global.fundus.mtls.issuerRef`          | The cert-manager issuer of the internal authority                                                                                                                                                                       |
| `tls.duration`, `tls.renewBefore`                                             | `2160h`, `720h`                               | Validity of the certificate and the renewal before its end                                                                                                                                                              |
| `metrics.enabled`, `metrics.port`                                             | `true`, `9464`                                | `/metrics` on its own port and ClusterIP Service, without authentication                                                                                                                                                |
| `metrics.serviceMonitor.enabled`                                              | `false`                                       | A ServiceMonitor; `interval` (`30s`) and `labels`                                                                                                                                                                       |
| `podDisruptionBudget.enabled`, `.maxUnavailable`                              | `true`, `1`                                   |                                                                                                                                                                                                                         |
| `podAntiAffinity`                                                             | `soft`                                        | Replicas on different nodes: `soft`, `hard` or `none`; `affinity` replaces it                                                                                                                                           |
| `serviceAccount.create`, `.name`, `.annotations`                              | `true`, `""`, `{}`                            | No token is mounted                                                                                                                                                                                                     |
| `podAnnotations`, `podLabels`                                                 | `{}`                                          | E.g. a Vault Agent injector's annotations                                                                                                                                                                               |
| `podSecurityContext`, `securityContext`                                       | uid 1000, read-only root, no caps             | Restricted pod security profile                                                                                                                                                                                         |
| `resources`                                                                   | requests 100m / 256Mi, limit 512Mi            |                                                                                                                                                                                                                         |
| `startupProbe`, `livenessProbe`                                               | `/api/mcp-gateway/v1/health/live`             |                                                                                                                                                                                                                         |
| `readinessProbe`                                                              | `/api/mcp-gateway/v1/health/ready`            | Ready once migrated and connected to PostgreSQL and Valkey                                                                                                                                                              |
| `nodeSelector`, `tolerations`, `affinity`                                     | `{}`, `[]`, `{}`                              |                                                                                                                                                                                                                         |
| `priorityClassName`                                                           | `""`                                          |                                                                                                                                                                                                                         |
| `terminationGracePeriodSeconds`                                               | `30`                                          |                                                                                                                                                                                                                         |
| `networkPolicy.enabled`                                                       | `true`                                        | Only the platform and its gateway reach the gateway                                                                                                                                                                     |
| `networkPolicy.gatewayPodLabels`                                              | `{}`                                          | The pod labels of the platform's gateway; those of the release's `service-gateway` when empty                                                                                                                           |
| `networkPolicy.platformPodLabels`                                             | `{}`                                          | The platform's pod labels; those of the release's `service-platform` when empty                                                                                                                                         |
| `networkPolicy.metricsFrom`                                                   | `[]`                                          | NetworkPolicy peers that may scrape `/metrics`; nobody when empty                                                                                                                                                       |
| `networkPolicy.dnsTo`                                                         | the pods `k8s-app: kube-dns` of `kube-system` | Where the gateway resolves names (port 53)                                                                                                                                                                              |
| `networkPolicy.egress`                                                        | `[]`                                          | Further egress rules of the gateway: an external PostgreSQL, Valkey, secret provider or OTLP collector. MCP servers and their authorization servers are never listed here: the gateway reaches them through the way out |
| `valkey.enabled`                                                              | `false`                                       | Evaluation: the gateway's own Valkey with a password; `image`, `resources`                                                                                                                                              |
| `databaseInit.image`                                                          | `postgres:18.7-alpine`                        | Evaluation: the image of the Job that creates the gateway's roles                                                                                                                                                       |
| `module-mcp-gateway.*`                                                        | 2 replicas, the chart's own image tag         | The console module ([Console module](#console-module), its chart's README)                                                                                                                                              |
| `global.fundus.*`                                                             | the platform chart's                          | `secretName`, `clusterNetworks` (required), `mtls`: read by every chart of the platform                                                                                                                                 |
| `fundus-platform.enabled`                                                     | `true`                                        | The platform chart; `false` in a bundle that has it once                                                                                                                                                                |
| `fundus-platform.service-platform.image`                                      | `service-platform` 0.57.0, by digest          | The platform's image                                                                                                                                                                                                    |
| `fundus-platform.service-gateway.image`, `fundus-platform.app-platform.image` | 0.57.0, 0.16.6, by digest                     | The images of the platform's gateway and of the host page                                                                                                                                                               |
| `fundus-platform.service-platform.extraEnv`                                   | `NODE_EXTRA_CA_CERTS`                         | The platform trusts the internal authority for its deliveries to the gateway                                                                                                                                            |
| `fundus-platform.service-platform.products.mcp-gateway`                       | the release `fundus`'s Service and module     | The registration ([Configuration](#configuration))                                                                                                                                                                      |
| `fundus-platform.service-platform.internalSubscribers.mcp-gateway`            | the release `fundus`'s webhook path           | The platform events the gateway handles ([Configuration](#configuration))                                                                                                                                               |
| `fundus-platform.service-platform.config.sections.products.mcp-gateway`       | references, Prometheus, mutual TLS, way out   | The gateway's section ([Configuration](#configuration))                                                                                                                                                                 |
| `fundus-platform.postgresql.clientPodLabels`                                  | `{}`                                          | Evaluation: the gateway's `app.kubernetes.io/name` and `instance`, so its pods reach PostgreSQL                                                                                                                         |
| `fundus-platform.*`                                                           |                                               | Every other value of the platform chart                                                                                                                                                                                 |

`values.schema.json` checks the values; the gateway checks its section of
`fundus.config.yaml` itself when it starts.

## Development

```bash
helm dependency build deploy/charts/fundus-mcp-gateway
helm lint --strict deploy/charts/fundus-mcp-gateway -f deploy/charts/fundus-mcp-gateway/ci/evaluation-values.yaml
kind create cluster --name fundus
docker build --secret id=npm_read_token,env=NPM_READ_TOKEN -f apps/service-mcp-gateway/Dockerfile -t fundus-mcp-gateway:ci .
docker build --secret id=npm_read_token,env=NPM_READ_TOKEN -f apps/module-mcp-gateway/Dockerfile -t module-mcp-gateway:ci .
docker build -f scripts/smoke-test/fixtures.Dockerfile -t fundus-first-run-fixtures:ci .
kind load docker-image fundus-mcp-gateway:ci module-mcp-gateway:ci fundus-first-run-fixtures:ci --name fundus
kubectl create secret docker-registry ghcr --docker-server=ghcr.io --docker-username=<github-user> --docker-password=<token>
kubectl apply -f scripts/smoke-test/fixtures.yaml
helm install cert-manager oci://quay.io/jetstack/charts/cert-manager --version v1.21.3 \
  --namespace cert-manager --create-namespace --set crds.enabled=true --wait
helm install fundus deploy/charts/fundus-mcp-gateway -f deploy/charts/fundus-mcp-gateway/ci/evaluation-values.yaml \
  --set image.repository=fundus-mcp-gateway --set image.tag=ci --set image.pullPolicy=Never \
  --set module-mcp-gateway.image.repository=module-mcp-gateway --set module-mcp-gateway.image.tag=ci \
  --set module-mcp-gateway.image.pullPolicy=Never \
  --set 'fundus-platform.service-platform.imagePullSecrets[0].name=ghcr' \
  --set 'fundus-platform.service-gateway.imagePullSecrets[0].name=ghcr' \
  --set 'fundus-platform.app-platform.imagePullSecrets[0].name=ghcr' --wait
kubectl port-forward service/first-run-webhook-receiver 4100:4100 &
FIRST_RUN_SCRIPT="$PWD/deploy/first-run.sh" MCP_SERVER_URL=http://first-run-mcp-stub:4000/mcp \
  WEBHOOK_URL=http://first-run-webhook-receiver:4100/webhook WEBHOOK_INBOX_URL=http://127.0.0.1:4100/deliveries \
  FUNDUS_PSQL="kubectl exec -i fundus-fundus-platform-postgresql-0 -- psql -U postgres -d fundus" \
  scripts/smoke-test/chart.sh fundus
```

The smoke test checks every replica of the platform, its gateway, its host
app, the MCP gateway and its module, the module over mutual TLS from the
platform's gateway and its refusal of a client without a certificate, the sign-in page through the platform's gateway,
mutual TLS, the NetworkPolicy, the registration and the MCP endpoint's
`401` through the platform's gateway. With `FIRST_RUN_SCRIPT`
it also runs the scripted first run up to a protected tool call (FUN-107;
the script's header lists what it gets), which needs a fresh install. CI
runs the same (`.github/workflows/ci.yml`, job `chart`) with
`deploy/first-run.sh`, a stub MCP server and a webhook receiver
(`scripts/smoke-test/fixtures.yaml`, image
`scripts/smoke-test/fixtures.Dockerfile`, allowed plain HTTP by
`ci/evaluation-values.yaml`), and again without it after an upgrade to
three replicas.

The chart's `version` and `appVersion` follow
`apps/service-mcp-gateway/package.json`, and those of `module-mcp-gateway`,
and this chart's dependency on it, follow `apps/module-mcp-gateway/package.json`.
`pnpm changeset:version` sets them (`scripts/syncChartVersion.ts`), and the
release workflow pushes each chart to `oci://ghcr.io/funduslabs/charts`
after the image of its version. A change to this chart is released with the
next version of service-mcp-gateway, a change to `module-mcp-gateway` with
the next version of the module: add a changeset for
`@fundusstack/service-mcp-gateway` or `@fundusstack/module-mcp-gateway`.
The platform chart's version is pinned exactly (0.57.0) in `Chart.yaml`, and
`Chart.lock` is not committed, so that the module's version can change
without a new lock. Helm takes no
digest for a dependency, so `Chart.yaml` names the chart's digest in a
comment, which CI and the release compare with the one `helm dependency
build` pulls. The platform's images are pinned by version and digest in
`values.yaml`, together with those of the compose bundle
(`deploy/compose.yaml`).
