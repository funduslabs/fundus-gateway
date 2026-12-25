---
"@fundusstack/service-mcp-gateway": minor
---

In a demo of the platform, `createServer`, a new URL in `updateServer`, storing a configuration with `updateServerCredentials`, `createConnectionAuthorization` and its callback are refused with `403` `feature_off_in_demo`, and with `503` `demo_mode_unknown` while the platform does not say whether the organization is a demo. Nothing is called or stored then. Servers and connections that exist go on working, and every other organization is unaffected.
