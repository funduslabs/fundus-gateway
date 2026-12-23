---
"@fundusstack/service-mcp-gateway": minor
---

Needs the platform 0.77 (`requiredPlatformVersion` `^0.77`): upgrade the platform first. The platform sends every mail through a mail service and no longer knows SMTP (`platform.mail.smtp` is removed). The Compose bundle and the chart run the platform 0.77.0 (`fundus-platform` 0.77.0, app-platform 0.27.5) with its SMTP mail service `service-smtp-mail` 0.2.0, which hands every mail to Mailpit; only the platform reaches it, and the MCP gateway reaches neither it nor Mailpit, which `check-health.sh` and the chart's smoke test check. Upgrading the bundle: add `MAIL_SIGNING_SECRET` to `.env` and move your SMTP settings to `smtp-mail.config.yaml`. Upgrading the chart: move them to `fundus-platform.service-smtp-mail.config.smtp` and add `mail-signing-secret` to the platform's Secret. `deploy/README.md` and the chart's README, "Mail", describe a real mail server and a mail service of your own.
