import type { components } from "../openapi/v1.ts";

/** What `servers.register` sends: name, URL, prefix, owner and credential mode, and an optional description. */
export type ServerRegistration = Readonly<
  components["schemas"]["ServersCreateDocument"]["data"]["attributes"]
>;
