---
"@fundusstack/service-gateway": patch
---

A call to an address that the platform blocks, such as the one of a deleted connector, is reported as a refused address (`upstream_address_forbidden`, `oauth_url_forbidden`) instead of as a fault of the installation.
