---
"@fundusstack/service-gateway": patch
---

`generate-certificates.sh` of the bundle now signs with SHA-256. With the `openssl` that comes with macOS it issued certificates signed with SHA-1, which the services refuse (`CA signature digest algorithm too weak`). If you created your certificates on macOS, run the script again. The authority can stay.
