import type { components } from "../openapi/v1.ts";

/** What `servers.update` changes: name, description, owner or URL (a new URL needs approval again), or the status alone (`blocked`, `approved`). */
export type ServerChanges = Readonly<components["schemas"]["ServersUpdateDocument"]["data"]["attributes"]>;
