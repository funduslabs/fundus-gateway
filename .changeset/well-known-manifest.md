---
"@fundusstack/service-mcp-gateway": minor
---

The gateway serves its manifest at `/.well-known/fundus-manifest` (`getManifest`), in the format the platform reads there: `slug`, permissions with `title`, the SpiceDB schema fragment, notifications with English and German templates (a server that waits for approval, changed tool and prompt definitions, a triggered kill switch, a requested re-identification) and the OAuth protected resource `/v1/mcp/{virtualServer}`. `version`, `module`, `navigation` and `slots` stay until the host loads the module configuration, and `events` until the gateway sends events in the plain envelope. `/fundus-manifest.json` (now `getEarlierManifest`, deprecated) still serves the earlier format, which `fundus-platform` 0.2 reads. Permissions are named `mcp-gateway.<name>` in the API document, errors and documentation; the SpiceDB names stay.
