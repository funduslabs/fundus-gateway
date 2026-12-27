# Changesets

Every change to `gateway-sdk`, `service-gateway` or `module-gateway` needs a changeset. Run `pnpm changeset`,
pick the affected packages and describe the change for the changelog. Everything in the repository gets the same version.
While it is below 1.0.0, a breaking change is `minor`, never `major`.
