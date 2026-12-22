---
"@fundusstack/service-mcp-gateway": minor
---

The shared credential of a server and the secret of a pre-registered OAuth client are secrets of the platform, `secret://<folder>/<NAME>`. The gateway stores only the reference, binds the secret to the server for the person who configures it, who needs the right `use`, and ends the binding when the server no longer needs it. It resolves values as itself, keeps them in memory only, and drops them in every replica on the platform's events.

Breaking:

- **Credentials of servers have to be entered again.** The database migration deletes the secrets the gateway stored itself, the `vault://` references and the pre-registered OAuth clients whose secret was one of either. These servers keep their approval, tools and permissions, but their calls are refused with `credential_unavailable` until somebody chooses a secret of the platform. People's connections stay.
- Needs the platform 0.71.1 or a later 0.71.x: upgrade the platform first.
- `secretProvider` is gone and stops the start. `vault://` references are refused.
- `secret` and `oauth.clientSecret` of `PATCH /v1/servers/{id}/credentials` and the credential mode `stored_secret` of servers and templates are gone, as are `isSecretStored` and `oauth.isClientSecretStored`.
- Add `platform.secret.updated`, `platform.secret.deleted`, `platform.secret_binding.deleted` and `platform.secret_source.updated` to the gateway's `internalSubscribers`.

The operator guide, "Upgrades and migrations", says what to do before and after.
