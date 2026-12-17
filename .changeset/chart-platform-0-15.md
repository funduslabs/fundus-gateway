---
"@fundusstack/service-mcp-gateway": minor
---

**Breaking (chart):** the chart fundus-mcp-gateway depends on fundus-platform 0.15.0. The gateway is registered without plans and subscribes to the platform's events as an internal subscriber (`fundus-platform.internalSubscribers.mcp-gateway`, signed with the Secret's new `webhook-secret`); `tls` serves it over mutual TLS with a cert-manager Certificate of the platform's internal authority (or `tls.existingSecret`) and checks that its section names the mounted files and the platform's internal address. The section's `platform.tenancy` is no longer checked against the platform, `audit.pseudonymKeys` and the Secret's `pseudonym-key-v1` are gone, `helm test` checks the gateway's Service, and `networkPolicy.gatewayPodLabels` admits the platform's gateway.
