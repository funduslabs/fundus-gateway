# 0007: The image fundus-mcp-gateway and the open-source bundle

- Status: accepted
- Date: 2026-12-02
- Builds on: [G-0011](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0011-reference-architecture.md) §2, §3 and §13,
  [G-0015](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0015-interim-github-packages-registry.md) (interim private registry),
  [0017 of fundusstack](https://github.com/funduslabs/fundusstack/blob/main/docs/decisions/0017-platform-image.md) (the image fundus-platform)

## Context

The open-source edition runs self-hosted from a container image with
PostgreSQL and environment configuration (AGENTS.md). A product ships as one
image that serves its module and its API (G-0011 §2.1), and its open-source
bundle is the platform images plus the product's image (G-0011 §2.3). The
platform publishes `fundus-platform` with a compose setup for product
development (fundusstack ADR 0017); the gateway follows the same contract
so that installations run both the same way.

Two things differ from the platform: the gateway's build installs
`@funduslabs/*` packages of `fundusstack` from the private GitHub Packages
registry, and the gateway must reach the platform's JWKS and API under the
name of the platform's base URL (the platform answers `404` on any other
host).

## Decision

1. **One image `fundus-mcp-gateway`**, built by
   `apps/service-mcp-gateway/Dockerfile` from the repository root. The build
   stage installs the service and its workspace dependencies, builds the
   packages, the console module and the Nitro output in dependency order;
   Nitro copies the module into `.output/public/` and serves it below
   `/module/<version>/`. The runtime stage holds `.output/` (every
   dependency bundled) and `migrations/` on the Node.js Alpine image of the
   platform's Dockerfile, with Alpine's security updates applied and without
   npm, Corepack or Yarn.
2. **Runtime contract, as fundus-platform's.** Runs as uid/gid `1000`,
   listens on `PORT` (3000), reads `FUNDUS_CONFIG`
   (`/etc/fundus/fundus.config.yaml`, mounted; the image holds no
   installation configuration, G-0011 §3.2), takes secrets from the
   environment and stops gracefully on `SIGTERM`. Nothing writes to disk, so
   it runs with a read-only root file system, no capabilities and
   `no-new-privileges`. Its `HEALTHCHECK` probes `GET /health/ready`
   (migrated, PostgreSQL and Valkey reachable); orchestrators use
   `/health/live` for liveness. OCI labels carry `version`, `revision`,
   `created`, `source` and `licenses`.
3. **Registry token as a BuildKit secret.** The install step mounts a
   read-only token as the secret `npm_token` and removes its `~/.npmrc` in
   the same step, so it is in no layer and no build argument (G-0015 §3).
   CI and the release use the repository secret `PACKAGES_READ_TOKEN`.
4. **Registry and versions as fundus-platform's.** The image goes to
   `ghcr.io/funduslabs/fundus-mcp-gateway`, private until the move to public
   registries (G-0015 §5). Its version is the one of
   `apps/service-mcp-gateway/package.json`, which Changesets versions like a
   published package (`privatePackages.version`). On every push to `main`
   the release workflow builds `linux/amd64` and `linux/arm64` when that
   version is not in the registry yet, and tags it `<version>`,
   `<major>.<minor>` and `latest`; it pushes only when the registry answers
   "not found", and never `0.0.0`.
5. **CI builds, scans and starts it on every pull request.** The job
   `bundle` builds the image from the checkout, fails on HIGH or CRITICAL
   findings of Trivy that have a fix, starts `deploy/` from empty volumes
   and runs `deploy/check-health.sh`: every platform and gateway replica
   healthy, the networks as below, and each gateway replica serving its
   manifest and module and reaching the platform's JWKS.
6. **The bundle `deploy/`** is the platform's compose setup (fundusstack
   `deploy/compose`) with the published image `fundus-platform` pinned to a
   version, plus two replicas of the gateway:
   - one PostgreSQL database `fundus` with a schema and two roles each for
     the platform and the gateway (`mcp_gateway_owner` migrates,
     `mcp_gateway_app` has no `BYPASSRLS` and owns no table), created by
     `postgres/init/` on an empty volume;
   - one `fundus.config.yaml` for the installation, mounted into every
     replica of both: `platform.products` lists the gateway, and
     `products.mcp-gateway` is the gateway's section; secrets are references
     to the environment, which `.env` fills (`generate-env.sh`);
   - the base URL is `http://fundus.localhost:3000`. Browsers and the host
     resolve `*.localhost` to loopback, and inside the bundle the proxy
     carries the network alias `fundus.localhost`, so the gateway reaches
     the platform under the base URL's name without split-horizon DNS;
   - the gateway's own password-protected Valkey for `Idempotency-Key`
     records, shared by its replicas (append-only file on a volume), in a
     network only the gateway joins. The gateway joins `fundus` and
     `database`, never `platform` (Mailpit, SpiceDB, the platform's Valkey
     without a password);
   - the platform reaches the gateway at `http://mcp-gateway:3000`, which
     Docker's DNS answers with every replica.
   - `upstream.protectedHosts` names the proxy, the platform and one alias
     of the gateway per network (`mcp-gateway.fundus`, `.database`,
     `.gateway`): Docker's DNS answers a name with the addresses on one
     network only, and every replica's address on each must be protected.
7. **Several replicas need nothing more.** Migrations run under a
   PostgreSQL advisory lock (ADR 0006), idempotency records live in Valkey,
   and the outbox is claimed with leases; no state is held in memory across
   requests.

## Consequences

- An installation runs the same two images on Docker or Kubernetes; the
  Helm chart (FUN-91) reuses this runtime contract.
- `docker compose up` from a clean checkout needs a `docker login ghcr.io`
  and, for the build, `NODE_AUTH_TOKEN` with `read:packages`, until the move
  to public registries. With a published gateway image no build is needed.
- The platform's version in the bundle is updated by hand (or Renovate)
  together with `requiredPlatformVersion` of the manifest.
- Like fundus-platform, changes that reach the image without a changeset for
  `@funduslabs/service-mcp-gateway` (a new contracts version, a base image
  update) publish no new image until the next version of the service. A
  change to the console module needs changesets for both
  `@funduslabs/mcp-gateway-contracts` (the manifest version names the
  module's immutable URL `/_modules/mcp-gateway/<version>/`, G-0016) and
  `@funduslabs/service-mcp-gateway` (the image); until a check enforces it,
  review asks for them.
- `apk upgrade` makes image builds depend on the state of Alpine's
  repositories; the scan keeps known, fixed vulnerabilities out.

## Alternatives considered

- **Including fundusstack's compose file:** the bundle must start from a
  clean checkout of this repository alone, and the platform repository is
  not public yet.
- **Base URL `http://localhost:3000` with `platform.url` pointing at the
  proxy:** the platform answers `404` for any host but the base URL's, and
  `localhost` cannot be aliased to another container.
- **A load balancer in front of the gateway replicas:** Docker's DNS spreads
  new connections already; production installations put a Kubernetes
  service or load balancer there.
- **Removing apk from the image:** it would also remove the package database
  the scan relies on.
