# Helm chart fundus-gateway

The Gateway on Kubernetes with everything it needs: the umbrella chart of
an installation. It depends on three charts:

- `fundus-platform` 0.88.0, the platform: its four deployables, each from
  its published image pinned by version and digest in this chart's values
  (`service-platform` 0.88.0, `service-proxy` 0.88.0, the single entry
  point in front of the platform and the gateway, `app-platform` 0.88.0,
  the host page, and `service-smtp-mail` 0.88.0, the mail service
  ([Mail](#mail))), and for evaluation PostgreSQL, SpiceDB, Valkey and Mailpit;
- [`service-gateway`](../service-gateway/README.md), the gateway's
  backend;
- [`module-gateway`](../module-gateway/README.md), its console module
  ([Console module](#console-module)).

The gateway is registered as a product and an internal subscriber of the
platform, served over mutual TLS with certificates of the platform's
internal authority, and signs in to the installation's one Valkey as an ACL
user of its own ([Valkey](#valkey)). The platform's section `setup` creates
the one tenant at the first start ([First run](#first-run)).

**Two replicas.** Every component runs with two replicas by default: the
platform's deployables (their charts' defaults),
`service-gateway.replicaCount` and `module-gateway.replicaCount`.

| Resource                                       | What it is                                                                                                                                  |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| The `service-gateway` chart                    | Deployment and Service `<release>-service-gateway`, its ConfigMap, Certificate and NetworkPolicies ([README](../service-gateway/README.md)) |
| The `module-gateway` chart                     | the console module, 2 replicas of static files over mutual TLS ([Console module](#console-module))                                          |
| The `fundus-platform` chart                    | the platform, with the gateway in `products` and `internalSubscribers`, and the ACL user `gateway` in its bundled Valkey                    |
| (from it) `<release>-service-proxy`            | the platform's proxy: every request of a client passes it, and it forwards the gateway's paths                                              |
| Secret `<release>-fundus-gateway-secrets`      | evaluation only (`secrets.generate`): the gateway's generated secrets ([Secrets](#secrets))                                                 |
| Job `<release>-fundus-gateway-database-<hash>` | evaluation only: creates the gateway's roles in the platform's bundled PostgreSQL                                                           |

Before anything is installed, this chart checks what spans the charts
([Configuration](#configuration)).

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

The images `service-gateway` and `module-gateway`, this chart and
the charts `service-gateway` and `module-gateway` are signed by their
digests with [cosign](https://docs.sigstore.dev/cosign/), keyless: the
release workflow of this repository signs with its GitHub OIDC token, so
there is no key to distribute, and the signature is recorded in Sigstore's
public transparency log. Each also carries a SLSA build provenance
(`https://slsa.dev/provenance/v1`), signed the same way, that names the
commit it was built from. Verify both before you install a version, with
cosign 3 logged in to ghcr.io (`cosign login ghcr.io -u <github-user>`, or
`docker login`):

```bash
verify() { # verify <artifact> <version>
  local identity='https://github.com/funduslabs/fundus-gateway/.github/workflows/release.yml@refs/heads/main'
  local issuer='https://token.actions.githubusercontent.com'
  cosign verify --certificate-identity "$identity" --certificate-oidc-issuer "$issuer" "ghcr.io/funduslabs/$1:$2"
  cosign verify-attestation --type slsaprovenance1 \
    --certificate-identity "$identity" --certificate-oidc-issuer "$issuer" "ghcr.io/funduslabs/$1:$2" > /dev/null
}
verify charts/fundus-gateway <version>    # the version of service-gateway
verify charts/service-gateway <version>   # the same version, which the chart above carries
verify service-gateway <version>
verify charts/module-gateway <version>    # the version of module-gateway, which the chart above carries
verify module-gateway <version>
```

`cosign verify` prints the digest it verified: pin the images to it
(`service-gateway.image.digest`, `module-gateway.image.digest`) so
the cluster runs exactly what was verified. The platform chart and its
images are signed the same way by the release workflow of `fundus-stack`
(identity
`https://github.com/funduslabs/fundus-stack/.github/workflows/release.yml@refs/heads/main`,
or with `fundusstack` for versions released before the repository was renamed);
its chart's README describes how to verify them. To enforce the signatures in
the cluster, give an admission controller such as Sigstore's
policy-controller or Kyverno these identities and the issuer. Versions
released before signing began carry no signature.

**Values are not templated.** The defaults name the resources of the
release `fundus`: the product's `origin` (the Service
`fundus-service-gateway`), `module` (the Service
`fundus-module-gateway`), the internal subscriber's `url`, the
`secretRef`s and the ACL user's `passwordSecret`
(`fundus-fundus-gateway-secrets`), and the `clientPodLabels`. For another
release name, set them for yours; the chart fails to render with the
expected values when they do not match. The gateway's own section derives
its addresses from the release name ([Configuration](#configuration)).

### Evaluation

Everything in the cluster, with random secrets, mutual TLS and one tenant
on `http://fundus.localhost:3000`, created at the platform's first start.
Mutual TLS needs [cert-manager](https://cert-manager.io):

```bash
helm install cert-manager oci://quay.io/jetstack/charts/cert-manager --version v1.21.3 \
  --namespace cert-manager --create-namespace --set crds.enabled=true --wait
helm install fundus oci://ghcr.io/funduslabs/charts/fundus-gateway --version <version> \
  -f evaluation-values.yaml \
  --set 'service-gateway.imagePullSecrets[0].name=ghcr' \
  --set 'module-gateway.imagePullSecrets[0].name=ghcr' \
  --set 'fundus-platform.service-platform.imagePullSecrets[0].name=ghcr' \
  --set 'fundus-platform.service-proxy.imagePullSecrets[0].name=ghcr' \
  --set 'fundus-platform.app-platform.imagePullSecrets[0].name=ghcr' \
  --set 'fundus-platform.service-smtp-mail.imagePullSecrets[0].name=ghcr' --wait
kubectl port-forward service/fundus-service-proxy 3000:3000 &
kubectl port-forward deployment/fundus-fundus-platform-mailpit 8025 &   # its UI listens on loopback only
curl -s http://fundus.localhost:3000/health/ready
```

with [`ci/evaluation-values.yaml`](./ci/evaluation-values.yaml) as
`evaluation-values.yaml`. From a checkout, `helm dependency build
deploy/charts/fundus-gateway` first and then the chart's directory
instead of the OCI reference. Its `global.fundus.clusterNetworks` are kind's
networks, but for the /24 of the first run's webhook receiver; set those of
your cluster.

Every request of a client reaches the platform and the gateway through the
platform's proxy, the Service `fundus-service-proxy`, which an Ingress
of the platform chart (`fundus-platform.ingress`) names in production.

[`scripts/smoke-test/chart.sh`](../../../scripts/smoke-test/chart.sh) checks such an install
([Development](#development)).

The generated Secrets of both charts and PostgreSQL's volume belong
together and outlive `helm uninstall`; to start over, delete all three:

```bash
helm uninstall fundus
kubectl delete secret fundus-fundus-gateway-secrets fundus-fundus-platform-secrets
kubectl delete pvc data-fundus-fundus-platform-postgresql-0
```

The bundled services are single instances without high availability or
backups. The bundled Valkey keeps nothing on disk: after its restart, a
request retried with the same `Idempotency-Key` runs again.

### Production

Bring external services (PostgreSQL, SpiceDB, Valkey; the
[service-gateway README](../service-gateway/README.md#external-services)
and the platform chart's README), the platform's Secret (the platform chart's
README, "Secrets") and the gateway's [Secret](#secrets), then install with
your values; [`ci/production-values.yaml`](./ci/production-values.yaml) is a
fuller example (an Ingress, OTLP, a secret file from a CSI driver).

```yaml
# values.yaml
global:
  fundus:
    secretName: fundus-platform # the platform's Secret
    clusterNetworks: [10.0.0.0/16, 10.96.0.0/12, 192.168.0.0/24] # pods, services, nodes
    mtls:
      issuerRef: { kind: ClusterIssuer, name: fundus-internal }
service-gateway:
  imagePullSecrets: [{ name: ghcr }]
  replicaCount: 3
  secrets:
    existingSecret: fundus-gateway
  tls:
    issuerRef: { kind: ClusterIssuer, name: fundus-internal }
  networkPolicy:
    metricsFrom:
      - namespaceSelector:
          matchLabels: { kubernetes.io/metadata.name: monitoring }
  config:
    platform:
      baseUrl: https://fundus.example.com
module-gateway:
  imagePullSecrets: [{ name: ghcr }]
fundus-platform:
  mtls:
    createAuthority: false
  ingress:
    enabled: true
    className: nginx
    tls: { enabled: true, secretName: fundus-tls }
  service-proxy:
    imagePullSecrets: [{ name: ghcr }]
  app-platform:
    imagePullSecrets: [{ name: ghcr }]
  service-smtp-mail: # the mail service (Mail)
    imagePullSecrets: [{ name: ghcr }]
    config:
      smtp: { host: smtp.example.com, user: fundus } # its password: smtp-password of the platform's Secret
  service-platform:
    imagePullSecrets: [{ name: ghcr }]
    products:
      gateway:
        secretRef: { name: fundus-gateway, key: platform-client-secret }
    internalSubscribers:
      gateway:
        secretRef: { name: fundus-gateway, key: webhook-secret }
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
```

The defaults register the gateway (`products`, `internalSubscribers`) and
give the platform `NODE_EXTRA_CA_CERTS`
([Mutual TLS](../service-gateway/README.md#mutual-tls)).

```bash
helm install fundus oci://ghcr.io/funduslabs/charts/fundus-gateway --version <version> -f values.yaml --wait
```

## First run

As for the compose bundle ([deploy/README.md](../../README.md#first-run)): with
`fundus-platform.service-platform.config.platform.setup` (`address`,
`organisation`, `ownerEmail`) the platform's first start creates the one
tenant and invites its owner by mail, and enables every product listed, the
Gateway among them. The gateway provisions itself for the tenant when
the platform enables it, so the owner can register servers after the first
sign-in. `helm test <release>` checks that the platform's proxy is ready,
and that the gateway's Service is ready and refuses a caller without a
credential (`403` without a client certificate with `tls.enabled`).

## Configuration

The platform and the gateway each read their own `fundus.config.yaml`. This
chart fills three parts of the values:

- **`fundus-platform.service-platform.products.gateway`**, the
  registration (`platform.products`): `origin` (the Service of
  `service-gateway`, `https://` with mutual TLS), `module.url` (the
  Service of `module-gateway`, `https://<release>-module-gateway:8080`)
  and `secretRef` (the secret of the gateway's service account, the same
  value as its `platform-client-secret`).
- **`fundus-platform.service-platform.internalSubscribers.gateway`**, the
  platform events the gateway handles (`platform.user.*`,
  `platform.tenant.updated`, `platform.tenant.purge_due`,
  `platform.product.*` and four events about secrets), posted to
  `<origin>/api/gateway/v1/webhooks/platform` and signed with
  `webhook-secret` of the gateway's Secret.
- **`service-gateway.config`**, the gateway's section
  `products.gateway`, which the
  [service README](../../../apps/service-gateway/README.md#configuration)
  describes in full. The chart `service-gateway` renders it into a
  ConfigMap of its own and derives the secret references, `keyManagement`,
  `platform.internalUrl`, `http.tls`, `wayOut.url` and
  `telemetry.prometheus` from the release
  ([its README](../service-gateway/README.md#configuration)); set at
  least `platform.baseUrl`.

The gateway's section was `fundus-platform.service-platform.config.sections.products.gateway`
up to chart 0.24; the chart fails with a message while that key is set.

`service-gateway` puts a checksum of its rendered section on the pod
template (`checksum/config`), so a `helm upgrade` that changes the section
rolls the gateway's replicas; no manual restart is needed. The platform's
charts do the same for their own configuration.

Before anything is installed, this chart checks: `platform.baseUrl` is the
tenant's address of the platform's `setup` (or on its `baseDomain`);
`platform.demos.baseUrl` is the platform's `demos.baseDomain`, or neither is
set; the registration and the internal subscriber name the Services of this release;
with `secrets.generate`, the `secretRef`s and
`service-gateway.secrets.existingSecret` name the generated Secret; the
bundled PostgreSQL and Valkey admit the gateway's pods (`clientPodLabels`);
and the bundled Valkey has the ACL user `gateway`.
`service-gateway` checks the section itself.

### Platform address

`platform.baseUrl` is the public address of the tenant, the origin of its
issuer, which signs the JWTs the gateway sends to the platform: with
`setup`, `<publicScheme>://<setup.address>` (`https` unless the platform's
`publicScheme` says otherwise). With mutual TLS the gateway calls the
platform at its internal address, `platform.internalUrl`, where the platform
takes the tenant from the JWT, so no pod needs to resolve the public name.
Without it the gateway reaches the platform at `platform.url` (else
`baseUrl`), which must reach the platform under the tenant's name.

When the platform has a domain of its own for demos
(`service-platform.config.platform.demos.baseDomain`), the gateway needs it
as `platform.demos.baseUrl`, `<publicScheme>://<demos.baseDomain>`. The
chart checks that both name the same domain, or neither: without it the
gateway sends nothing to the platform for a demo, and the platform waits for
the confirmation of its deletion.

## Valkey

An installation has one Valkey. Each service signs in as an ACL user of its
own with a key prefix of its own. The gateway is the ACL user `gateway`:
it reaches only keys `gateway:*` (it prefixes every key), no pub/sub
channel, and the commands `+@read +@write +@connection +@transaction
-@dangerous +info`.

- **Evaluation.** The platform chart's bundled Valkey has no default user.
  The defaults of `fundus-platform.valkey.users` add `gateway`, with its
  password from `valkey-password` of the gateway's Secret, and
  `fundus-platform.valkey.clientPodLabels` lets the gateway's pods through
  Valkey's NetworkPolicy. The generated `valkey-url` names the user.
- **Production.** Create the same ACL user in your Valkey, for example
  `ACL SETUSER gateway on >… resetchannels ~gateway:* -@all +@read +@write +@connection +@transaction -@dangerous +info`,
  and put `redis://gateway:<password>@<host>:6379` into `valkey-url` of
  the gateway's Secret.

## Console module

The chart [`module-gateway`](../module-gateway/README.md) runs the
console module from its own image, `module-gateway`. That image holds the
module's build and a static file server, and no code of the service. Its
values go under `module-gateway`. The image's tag defaults to that chart's
`appVersion`, the version of `apps/module-gateway`, so the console is
released and updated without the service, and the other way round.

- **Mutual TLS.** With `global.fundus.mtls.enabled` it serves only HTTPS with
  a certificate of the same issuer (`global.fundus.mtls.issuerRef`) and
  answers `403` to a client without a certificate of the internal
  authority. Its health checks are the exception.
- **Who reaches it.** Its NetworkPolicy admits only `service-proxy`, the
  platform's module proxy. The product's `module.url` must name its Service,
  `https://<release>-module-gateway:8080` (the chart fails to render
  otherwise).

## Mail

The platform hands every mail (sign-in codes, invitations, welcome mails,
the reminder of deletions) to one mail service, through an encrypted queue
of its own, and knows no SMTP; the platform chart's README, "Mail",
describes it. By default the chart `fundus-platform` installs the SMTP mail
service `service-smtp-mail`, which the platform finds without further
settings, and both read the signing secret `mail-signing-secret` of the
platform's Secret (`global.fundus.secretName`; generated with
`fundus-platform.secrets.generate`). Give it your mail server:

```yaml
fundus-platform:
  service-smtp-mail:
    config:
      smtp:
        host: smtp.example.com
        port: 587 # 465 with tls: implicit
        user: fundus # its password: the key smtp-password of the platform's Secret
    networkPolicy:
      smtpTo: [{ ipBlock: { cidr: 203.0.113.25/32 } }] # the mail server; every address when empty
```

For evaluation, [`ci/evaluation-values.yaml`](./ci/evaluation-values.yaml)
points it at the bundled Mailpit. For a mail service of your own, turn the
SMTP mail service off and name yours, with its signing secret in a Secret:

```yaml
fundus-platform:
  service-smtp-mail:
    enabled: false
  service-platform:
    mailService:
      url: https://mail.example.com/fundus
      secretRef: { name: fundus-mail-service, key: signing-secret }
```

The mail service can read sign-in codes and invitation links. Only the
platform's pods reach the SMTP mail service, and only it reaches Mailpit
(NetworkPolicies of `fundus-platform`); the gateway reaches neither,
which [`scripts/smoke-test/chart.sh`](../../../scripts/smoke-test/chart.sh)
checks. Let only the platform's pods (`app.kubernetes.io/name:
service-platform`, `app.kubernetes.io/component: platform`) reach a mail
service of your own in the cluster.

## Secrets

The gateway's Secret and its keys are described in the
[service-gateway README](../service-gateway/README.md#secrets).
`service-gateway.secrets.existingSecret` names it (default
`<release>-fundus-gateway-secrets`), and so do the `secretRef`s of the
platform's `products` and `internalSubscribers` (its `platform-client-secret`
and `webhook-secret`). In production it is the operator's Secret: set the
same name in all three.

`secrets.generate` (evaluation only) creates the Secret
`<release>-fundus-gateway-secrets` with random values for the platform's
bundled PostgreSQL and Valkey: among them `valkey-password`, the password of
the ACL user `gateway`, and `valkey-url`,
`redis://gateway:<password>@<release>-fundus-platform-valkey:6379`. A Job
creates the gateway's roles with those passwords. It keeps the values of an
existing Secret, which only `helm install` and `helm upgrade` against the
cluster can read; rendered without the cluster (`helm template`, many
GitOps tools), bring your own Secret.

## Upgrades

**There is no upgrade from the chart `fundus-mcp-gateway`** (up to 0.41):
the gateway's names, database schema and relationships changed. Install this
chart as a new release with a new database and a new SpiceDB
([operator guide](../../../.docs/operator-guide.md#8-upgrades-and-migrations)).

## Values

| Key                                                                                    | Default                                                       | Description                                                                                                             |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `global.fundus.*`                                                                      | the platform chart's                                          | `secretName`, `clusterNetworks` (required), `mtls`: read by every chart of the installation                             |
| `secrets.generate`                                                                     | `false`                                                       | Evaluation: generate the gateway's Secret; needs the platform's bundled PostgreSQL and Valkey and its generated secrets |
| `databaseInit.image`                                                                   | `postgres:18.7-alpine`                                        | Evaluation: the image of the Job that creates the gateway's roles                                                       |
| `fundus-platform.service-platform.image`                                               | `service-platform` 0.88.0, by digest                          | The platform's image                                                                                                    |
| `fundus-platform.service-proxy.image`, `fundus-platform.app-platform.image`            | 0.88.0, 0.88.0, by digest                                     | The images of the platform's proxy and of the host page                                                                 |
| `fundus-platform.service-smtp-mail.image`                                              | `service-smtp-mail` 0.88.0, by digest                         | The image of the SMTP mail service ([Mail](#mail))                                                                      |
| `fundus-platform.service-smtp-mail.config.smtp`                                        |                                                               | The mail server; `host` is required while the SMTP mail service is on ([Mail](#mail))                                   |
| `fundus-platform.service-platform.extraEnv`                                            | `NODE_EXTRA_CA_CERTS`                                         | The platform trusts the internal authority for its deliveries to the gateway                                            |
| `fundus-platform.service-platform.products.gateway`                                    | the release `fundus`'s Services                               | The registration ([Configuration](#configuration))                                                                      |
| `fundus-platform.service-platform.internalSubscribers.gateway`                         | the release `fundus`'s webhook path                           | The platform events the gateway handles ([Configuration](#configuration))                                               |
| `fundus-platform.valkey.users`                                                         | the ACL user `gateway`                                        | With the bundled Valkey: the gateway's user ([Valkey](#valkey))                                                         |
| `fundus-platform.valkey.clientPodLabels`, `fundus-platform.postgresql.clientPodLabels` | `app.kubernetes.io/name: service-gateway`, `instance: fundus` | With the bundled services: the gateway's pods and its database Job may connect                                          |
| `fundus-platform.*`                                                                    |                                                               | Every other value of the platform chart                                                                                 |
| `service-gateway.*`                                                                    | 2 replicas, the Secret `<release>-fundus-gateway-secrets`     | The gateway ([its README](../service-gateway/README.md#values)); `config.platform.baseUrl` is required                  |
| `module-gateway.tour.enabled`                                                          | `false`                                                       | The console's guided tour, which the platform offers in demos                                                           |
| `module-gateway.*`                                                                     | 2 replicas, the chart's own image tag                         | The console module ([Console module](#console-module), its chart's README)                                              |

`values.schema.json` checks this chart's own values; each dependency checks
its own.

## Development

```bash
helm dependency build deploy/charts/fundus-gateway
helm lint --strict deploy/charts/fundus-gateway -f deploy/charts/fundus-gateway/ci/evaluation-values.yaml
kind create cluster --name fundus
docker build --secret id=npm_read_token,env=NPM_READ_TOKEN -f apps/service-gateway/Dockerfile -t fundus-gateway:ci .
docker build --secret id=npm_read_token,env=NPM_READ_TOKEN -f apps/module-gateway/Dockerfile -t module-gateway:ci .
docker build -f scripts/smoke-test/fixtures.Dockerfile -t fundus-first-run-fixtures:ci .
kind load docker-image fundus-gateway:ci module-gateway:ci fundus-first-run-fixtures:ci --name fundus
kubectl create secret docker-registry ghcr --docker-server=ghcr.io --docker-username=<github-user> --docker-password=<token>
kubectl apply -f scripts/smoke-test/fixtures.yaml
helm install cert-manager oci://quay.io/jetstack/charts/cert-manager --version v1.21.3 \
  --namespace cert-manager --create-namespace --set crds.enabled=true --wait
helm install fundus deploy/charts/fundus-gateway -f deploy/charts/fundus-gateway/ci/evaluation-values.yaml \
  --set service-gateway.image.repository=fundus-gateway --set service-gateway.image.tag=ci \
  --set service-gateway.image.pullPolicy=Never \
  --set module-gateway.image.repository=module-gateway --set module-gateway.image.tag=ci \
  --set module-gateway.image.pullPolicy=Never \
  --set 'fundus-platform.service-platform.imagePullSecrets[0].name=ghcr' \
  --set 'fundus-platform.service-proxy.imagePullSecrets[0].name=ghcr' \
  --set 'fundus-platform.app-platform.imagePullSecrets[0].name=ghcr' --wait
kubectl port-forward service/first-run-webhook-receiver 4100:4100 &
FIRST_RUN_SCRIPT="$PWD/deploy/first-run.sh" MCP_SERVER_URL=http://first-run-mcp-stub:4000/mcp \
  WEBHOOK_URL=http://first-run-webhook-receiver:4100/webhook WEBHOOK_INBOX_URL=http://127.0.0.1:4100/deliveries \
  FUNDUS_PSQL="kubectl exec -i fundus-fundus-platform-postgresql-0 -- psql -U postgres -d fundus" \
  scripts/smoke-test/chart.sh fundus
```

The smoke test checks every replica of the platform, its proxy, its host
app, the gateway and its module, the module over mutual TLS from the
platform's proxy and its refusal of a client without a certificate, that
the gateway's Valkey user reaches only its own keys, the sign-in page
through the platform's proxy, mutual TLS, the NetworkPolicy, the
registration and the MCP endpoint's `401` through the platform's proxy.
With `FIRST_RUN_SCRIPT` it also runs the scripted first run up to a
protected tool call (the script's header lists what it gets), which needs a
fresh install. CI runs the same (`.github/workflows/ci.yml`, job `chart`)
with `deploy/first-run.sh`, a stub MCP server and a webhook receiver
(`scripts/smoke-test/fixtures.yaml`, image
`scripts/smoke-test/fixtures.Dockerfile`, allowed plain HTTP by
`ci/evaluation-values.yaml`), and again without it after an upgrade to
three replicas, which must keep the tenant. Its lint step renders the
gateway's `fundus.config.yaml` for every values file in `ci/`
(`--show-only charts/service-gateway/templates/configmap.yaml`) and
checks it with `pnpm --filter @fundusstack/service-gateway config:check`.

The `version` and `appVersion` of this chart and of `service-gateway`,
and this chart's dependency on it, follow
`apps/service-gateway/package.json`; those of `module-gateway`, and
the dependency on it, follow `apps/module-gateway/package.json`.
`pnpm changeset:version` sets them (`scripts/syncChartVersion.ts`), and the
release workflow pushes each chart to `oci://ghcr.io/funduslabs/charts`
after the image of its version. A change to this chart or to
`service-gateway` is released with the next version of
service-gateway, a change to `module-gateway` with the next version
of the module: add a changeset for `@fundusstack/service-gateway` or
`@fundusstack/module-gateway`. The platform chart's version is pinned
exactly (0.88.0) in `Chart.yaml`, and `Chart.lock` is not committed, so that
the versions of the local charts can change without a new lock. Helm takes
no digest for a dependency, so `Chart.yaml` names the chart's digest in a
comment, which CI and the release compare with the one `helm dependency
build` pulls. The platform's images are pinned by version and digest in
`values.yaml`, together with those of the compose bundle
(`deploy/compose.yaml`).
