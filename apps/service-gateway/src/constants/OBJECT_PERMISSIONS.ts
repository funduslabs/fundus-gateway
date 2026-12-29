/**
 * The per-object permissions of the schema fragment that the gateway checks, named `gateway/<definition>#<permission>`. They
 * are never given through roles; the gateway writes their relationships.
 * The audit record of a call names the one that was evaluated.
 */
export const OBJECT_PERMISSIONS = {
  /** May use the gateway and is not stopped: checked on every MCP request. */
  gatewayAdmitted: "gateway/gateway#admitted",
  /** Stop a person and release them again. */
  gatewayStop: "gateway/gateway#stop",
  /** Ask for the tool-call totals of a day; only services of the installation hold it. */
  gatewayCountToolCalls: "gateway/gateway#count_tool_calls",
  /** Approved, not stopped, and the person admitted. */
  serverAvailable: "gateway/server#available",
  /** List and read the server's resources. */
  serverReadResources: "gateway/server#read_resources",
  /** Pass the server's sampling requests to the person's client. */
  serverSample: "gateway/server#sample",
  /** Change the server, its tools, prompts and grants. */
  serverManage: "gateway/server#manage",
  /** Approve the server and its definitions, set observe mode. */
  serverApprove: "gateway/server#approve",
  /** Stop and release the server, its tools and prompts. */
  serverStop: "gateway/server#stop",
  /** Approved and not stopped, on an available server. */
  toolAvailable: "gateway/tool#available",
  /** Granted and available: evaluated for every tools/call. */
  toolCall: "gateway/tool#call",
  /** What the gateway enforces: call, or available while the server is in observe mode. */
  toolAdmit: "gateway/tool#admit",
  /** Approved and not stopped, on an available server. */
  promptAvailable: "gateway/prompt#available",
  /** Granted and available: list and get the prompt and complete its arguments. */
  promptGet: "gateway/prompt#get",
} as const;
