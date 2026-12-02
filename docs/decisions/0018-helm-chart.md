# 0018: The Helm chart fundus-mcp-gateway

- Status: accepted
- Date: 2026-12-02
- Builds on: [G-0011](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0011-reference-architecture.md) §2.3, §3 and §6.7,
  [G-0015](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0015-interim-github-packages-registry.md) (interim private registry),
  [0007](./0007-gateway-image-and-open-source-bundle.md) (the image and the compose bundle),
  [0019 of fundusstack](https://github.com/funduslabs/fundusstack/blob/main/docs/decisions/0019-platform-helm-chart.md) (the chart fundus-platform)

## Context

The first release includes a Helm chart for Kubernetes with several
replicas. Product charts `fundus-<slug>` depend on the platform chart
`fundus-platform` (fundusstack ADR 0019), which renders the installation's
one `fundus.config.yaml` as the ConfigMap `<release>-fundus-config` and
registers products from its values. Helm values are not templated, and a
parent chart cannot change the values its dependency renders with, so
whatever this chart puts into the platform's configuration is static.

The gateway reaches the platform's JWKS and API under the name of the
platform's base URL only (ADR 0007), must be reachable only through the
platform (G-0011 §6.7), and must never let upstream requests reach the
installation's own services.

## Decision

1. **One chart `deploy/charts/fundus-mcp-gateway/`**, depending on
   `fundus-platform` from `oci://ghcr.io/funduslabs/charts` with the
   condition `fundus-platform.enabled` (on by default; a bundle of several
   products turns it off and has the platform once). The platform's
   version is pinned by `Chart.yaml` and `Chart.lock`, together with the
   platform image of the compose bundle.
2. **The gateway runs as fundus-platform does.** A Deployment with two
   replicas by default and soft pod anti-affinity over nodes (`hard` on
   request), a PodDisruptionBudget (one replica unavailable at a time),
   startup and liveness probes on `/health/live`, readiness on
   `/health/ready`, the restricted pod security profile (uid 1000,
   read-only root file system, no capabilities, no service account token),
   and the Prometheus endpoint on its own port behind a ClusterIP Service
   `…-metrics`. The gateway's Service is always ClusterIP.
3. **Registration and configuration through the platform chart's values.**
   The chart's `values.yaml` registers the product
   (`fundus-platform.products.mcp-gateway`: origin, `secretRef`, plan
   `self-hosted`, optional webhooks) and holds the gateway's section
   (`fundus-platform.config.sections.products.mcp-gateway`), whose secrets
   are references to the variables of the gateway's Deployment. The
   gateway mounts `<release>-fundus-config`: one file per installation
   (G-0011 §3.2). Names that depend on the release (origin, `secretRef`,
   protected hosts) default to the release `fundus`; since they cannot be
   templated, the chart **checks them** whenever it renders for a release
   with its own `fundus-platform`: the section exists, its secrets are
   references to variables the Deployment sets, tenancy and base URL are
   the platform's, the Prometheus endpoint matches `metrics`, the origin is
   this chart's Service, generated secrets are the ones referenced, and
   `upstream.protectedHosts` names every Service of the installation (the
   gateway, a headless Service of its replicas, its metrics and Valkey, the
   platform, its metrics and the bundled services). A mismatch fails the
   render with the expected value. `helm lint` has no release, so it skips
   these checks.
4. **Secrets by reference only.** The gateway's Secret
   (`secrets.existingSecret`, fixed keys) fills the references; Vault and
   Azure Key Vault reach the gateway as files (`${file:/path}`) through
   `extraVolumes` (Secrets Store CSI driver) or the Vault Agent injector
   (`podAnnotations`). The chart never takes a secret value in its values.
5. **Reachable only from the platform.** A NetworkPolicy admits the
   platform's pods (derived from `fundus-platform`, or
   `networkPolicy.platformPodLabels`) to the gateway's port, and only
   `networkPolicy.metricsFrom` to its metrics port, which is closed when
   that is empty. Egress stays open: upstream MCP servers are anywhere, and
   the gateway's address guard keeps them off its own infrastructure.
6. **Platform address.** The chart does not rewrite names: in production
   the base URL's name resolves in the cluster like anywhere else (to the
   Ingress), and where it does not, the operator adds split-horizon DNS or
   `platform.url`. For kind, `ci/split-horizon-dns.sh` adds a CoreDNS
   rewrite of `fundus.localhost` to the platform's Service.
7. **Evaluation** (`secrets.generate`, `valkey.enabled`, the platform's
   bundled PostgreSQL): the chart generates the gateway's Secret (kept on
   upgrades and uninstall, never regenerated), runs its own Valkey with a
   password and a NetworkPolicy that admits the gateway only, and a Job
   creates `mcp_gateway_owner` and `mcp_gateway_app` in the platform's
   database `fundus` with the PostgreSQL superuser of the platform's
   generated Secret, as `deploy/postgres/init/20-mcp-gateway.sh` does for
   compose. The Job is a plain resource named after its script and image,
   not a hook: `helm install --wait` would wait for the gateway before a
   post-install hook ran, and the gateway's init container waits for its
   roles instead of restarting.
8. **Release as fundus-platform's chart.** `version` and `appVersion`
   follow `apps/service-mcp-gateway/package.json`
   (`scripts/syncChartVersion.ts` in `pnpm changeset:version`; CI checks
   it). After the image of a version, the release workflow packages the
   chart and pushes it to `oci://ghcr.io/funduslabs/charts` (package
   `charts/fundus-mcp-gateway`, private like the image) when that version is
   not in the registry yet; never `0.0.0`. The dependency is read with the
   repository's read-only token.
9. **Tests.** CI lints the chart with every `ci/*-values.yaml`, checks the
   gateway's section each renders against the gateway's schema with the
   variables its Deployment sets (`config:check`), validates the
   production-like manifests against a kind cluster's API server, and
   installs the evaluation values on kind with the image built from the
   checkout: every replica of both ready; each gateway replica ready,
   serving its manifest and module, reaching the JWKS under the base URL's
   name and serving `/metrics`; a pod other than the platform cannot reach
   the gateway; the platform registers the gateway; after the operator
   creates the tenant, the MCP endpoint answers `401` with its
   `resource_metadata` challenge through the platform, and `helm test`
   checks the same; then an upgrade to three replicas and the same checks.
   The scripted first run up to a protected tool call (FUN-107) plugs into
   the smoke test as `FIRST_RUN_SCRIPT`.

## Consequences

- An installation with another release name sets the origin, `secretRef`
  and protected hosts itself; the chart tells it which values it expects.
- Prometheus scrapes the gateway only after the operator lists it in
  `networkPolicy.metricsFrom`.
- Like the image, chart changes without a new service-mcp-gateway version
  are not released: a pull request that changes the chart adds a changeset
  for `@funduslabs/service-mcp-gateway`.
- A new platform chart version is taken with `helm dependency update`, in
  step with the compose bundle's platform image and the manifest's
  `requiredPlatformVersion`.
- The evaluation Valkey keeps nothing on disk: a restart forgets
  `Idempotency-Key` records.

## Alternatives considered

- **A ConfigMap of the gateway's own** with a computed section: release
  names could be templated, but the installation would have two
  configuration files, against G-0011 §3.2.
- **Protected hosts as `${env:…}` references** set by the Deployment: no
  hard-coded names, but one reference per list item, which operators would
  have to keep in step with the chart.
- **A post-install hook for the database roles:** waits for the gateway,
  which waits for the roles, under `helm install --wait`.
- **An init container that creates the roles:** every gateway pod would
  hold the PostgreSQL superuser's password.
- **`hostAliases` to the platform's Service instead of DNS:** needs the
  Service's address, which does not exist before the first install.
