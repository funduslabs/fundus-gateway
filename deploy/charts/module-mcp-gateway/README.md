# Helm chart module-mcp-gateway

The console module of the MCP Gateway on Kubernetes: the image `module-mcp-gateway`
([`apps/module-mcp-gateway`](../../../apps/module-mcp-gateway/README.md#the-image)), the module's build served as static
files by `@fundusstack/server-sdk/static`. It mirrors the chart `app-platform` of fundusstack. The chart
[`fundus-mcp-gateway`](../fundus-mcp-gateway/README.md) installs it as a dependency and sets its values under
`module-mcp-gateway`. Its version follows `apps/module-mcp-gateway/package.json`, so the console can be released and
updated without the service.

| Resource                                                | What it is                                                                                         |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Deployment `<release>-module-mcp-gateway`               | 2 replicas spread over nodes, probes on `/health/live` and `/health/ready`                         |
| Service `<release>-module-mcp-gateway`                  | port `http` (8080), the product's `module.url`; ClusterIP                                          |
| ConfigMap `<release>-module-mcp-gateway-config`         | its section `moduleMcpGateway` of `fundus.config.yaml`: the TLS files with mutual TLS              |
| Certificate `<release>-module-mcp-gateway-internal-tls` | with `global.fundus.mtls.enabled`: its server certificate of the internal authority (cert-manager) |
| NetworkPolicy                                           | only the pods of `service-gateway`, the platform's module proxy, on `http`                         |
| PodDisruptionBudget                                     | one replica unavailable at a time                                                                  |

**Mutual TLS.** With `global.fundus.mtls.enabled` (the default, like the platform's) the server answers only HTTPS
with its certificate of the internal authority from `global.fundus.mtls.issuerRef`. A client without a certificate of
that authority gets `403`, except on the health checks, which the probes reach over `scheme: HTTPS`. cert-manager
renews the certificate `renewBefore` its end, and the server reads the renewed files without a restart. Only
`service-gateway` holds a client certificate it accepts and reaches the pods, and it serves the files to browsers
below `/_modules/mcp-gateway/`.

**Guided tour.** The image holds the console twice, without and with the guided tour through its pages. With
`tour.enabled` the server serves the build that has it (`directory: /srv-tour` in its configuration), and the platform
offers the tour in demos: once at the first sign-in of the demo's owner, and in its menus. Off, the default, the
console has nothing that shows the tour: no question, no menu entry and no request. A change rolls the replicas.

## Values

| Key                                                  | Default                                        | Description                                                                 |
| ---------------------------------------------------- | ---------------------------------------------- | --------------------------------------------------------------------------- |
| `image.repository`                                   | `ghcr.io/funduslabs/module-mcp-gateway`        | Image of module-mcp-gateway                                                 |
| `image.tag`, `image.digest`, `image.pullPolicy`      | the chart's `appVersion`, `""`, `IfNotPresent` | `digest` (`sha256:…`) pulls by digest when set                              |
| `imagePullSecrets`                                   | `[]`                                           | Pull secret for ghcr.io while the image is private                          |
| `replicaCount`                                       | `2`                                            | Replicas                                                                    |
| `logLevel`                                           | `info`                                         | Minimum level of its JSON log lines                                         |
| `tour.enabled`                                       | `false`                                        | The guided tour, which the platform offers in demos (above)                 |
| `extraVolumes`, `extraVolumeMounts`                  | `[]`                                           |                                                                             |
| `service.type`, `service.port`                       | `ClusterIP`, `8080`                            |                                                                             |
| `networkPolicy.enabled`                              | `true`                                         | Only the platform's gateway reaches the module                              |
| `networkPolicy.gatewayPodLabels`                     | `{}`                                           | The pod labels of `service-gateway`; those of the release's when empty      |
| `podDisruptionBudget.enabled`, `.maxUnavailable`     | `true`, `1`                                    |                                                                             |
| `serviceAccount.create`, `.name`, `.annotations`     | `true`, `""`, `{}`                             | No token is mounted                                                         |
| `podAnnotations`, `podLabels`                        | `{}`                                           |                                                                             |
| `podSecurityContext`, `securityContext`              | uid 1000, read-only root, no caps              | Restricted pod security profile                                             |
| `resources`                                          | requests 10m / 64Mi, limit 256Mi               |                                                                             |
| `startupProbe`, `livenessProbe`, `readinessProbe`    | `/health/live`, `/health/ready`                | `scheme: HTTPS` with mutual TLS                                             |
| `topologySpreadConstraints`                          | one per node where possible                    | `[]` turns it off                                                           |
| `nodeSelector`, `tolerations`, `affinity`            | `{}`, `[]`, `{}`                               |                                                                             |
| `priorityClassName`, `terminationGracePeriodSeconds` | `""`, `30`                                     |                                                                             |
| `global.fundus.mtls`                                 | on, the platform's Issuer, `2160h`, `720h`     | `enabled`, `issuerRef`, `duration`, `renewBefore`: shared with the platform |
