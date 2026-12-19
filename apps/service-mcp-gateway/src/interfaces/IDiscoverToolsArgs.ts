import type { CREDENTIAL_MODES } from "../constants/CREDENTIAL_MODES.ts";

/** The server a tool discovery asks. */
export interface IDiscoverToolsArgs {
  /** Its MCP endpoint. */
  readonly url: string;
  /** How its target system is reached; decides what a `401` means. */
  readonly credentialMode: (typeof CREDENTIAL_MODES)[number];
  /** The server's resolved credential as headers (`credentialHeadersOf`); none while it has none configured. */
  readonly credentialHeaders?: Readonly<Record<string, string>>;
}
