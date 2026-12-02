import type { credentialModes } from "../serverConstants.ts";

/** The server a tool discovery asks. */
export interface DiscoveryInput {
  /** Its MCP endpoint. */
  readonly url: string;
  /** How its target system is reached; decides what a `401` means. */
  readonly credentialMode: (typeof credentialModes)[number];
}
