/**
 * The per-object permissions of the schema fragment that the gateway checks
 * (ADR 0001 §1, §3), named `mcp_gateway/<definition>#<permission>`. They
 * are never given through roles; the gateway writes their relationships.
 * The audit record and the call events name the one that was evaluated.
 */
export const objectPermissions = {
  /** May use the gateway and is not stopped: checked on every MCP request. */
  gatewayAdmitted: "mcp_gateway/gateway#admitted",
  /** Stop a person and release them again. */
  gatewayStop: "mcp_gateway/gateway#stop",
  /** Approved, not stopped, and the person admitted. */
  serverAvailable: "mcp_gateway/server#available",
  /** List and read the server's resources. */
  serverReadResources: "mcp_gateway/server#read_resources",
  /** Pass the server's sampling requests to the person's client. */
  serverSample: "mcp_gateway/server#sample",
  /** Change the server, its tools, prompts and grants. */
  serverManage: "mcp_gateway/server#manage",
  /** Approve the server and its definitions, set observe mode. */
  serverApprove: "mcp_gateway/server#approve",
  /** Stop and release the server, its tools and prompts. */
  serverStop: "mcp_gateway/server#stop",
  /** Approved and not stopped, on an available server. */
  toolAvailable: "mcp_gateway/tool#available",
  /** Granted and available: evaluated for every tools/call. */
  toolCall: "mcp_gateway/tool#call",
  /** What the gateway enforces: call, or available while the server is in observe mode. */
  toolAdmit: "mcp_gateway/tool#admit",
  /** Approved and not stopped, on an available server. */
  promptAvailable: "mcp_gateway/prompt#available",
  /** Granted and available: list and get the prompt and complete its arguments. */
  promptGet: "mcp_gateway/prompt#get",
} as const;
