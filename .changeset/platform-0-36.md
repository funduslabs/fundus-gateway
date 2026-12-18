---
"@fundusstack/service-mcp-gateway": minor
"@fundusstack/module-mcp-gateway": minor
---

The gateway runs on the platform 0.36 (FUN-272): its manifest requires `^0.36`, and the Compose bundle and the Helm chart run `service-platform` 0.36.0, `service-gateway` 0.36.0 and `app-platform` 0.15.9 (chart `fundus-platform` 0.36.0), pinned by digest. The host page now comes from `app-platform`, which serves it over mutual TLS to the platform's gateway alone: Compose replaces the one-shot `host-page` with the service `app-platform` (its certificate from `./generate-certificates.sh`, run it again; the network `host`, 10.89.255.0/24), the platform's gateway gets `appPlatformUrl`, and the chart no longer sets `service-platform.hostPage`. `platform.http.behindGateway` is gone from the bundle's `fundus.config.yaml`. The console is built with `@fundusstack/module-sdk` 0.36.0 and `@fundusstack/ui` 3.1.5, which `app-platform` 0.15.9 shares.
