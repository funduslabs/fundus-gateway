/**
 * The features of the gateway that are off in demos (`demoFeatures` of the
 * manifest): nobody connects a system of their own to a tenant with invented
 * data. The service refuses them, and the console asks for them by name and
 * shows something else in their place.
 */
export const DEMO_FEATURES = [
  /** Register an MCP server, change the URL of one and store the credentials it is reached with. */
  { name: "connect_servers", title: { en: "Connect own MCP servers", de: "Eigene MCP-Server verbinden" } },
  /** Connect one's own account at the target system of a server. */
  { name: "connect_accounts", title: { en: "Connect own accounts", de: "Eigene Konten verbinden" } },
] as const;
