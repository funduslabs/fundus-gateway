import type { ServerRow } from "../../../interfaces/ServerRow.ts";

/** Whether a server waits for its credential before its tools can be discovered. */
export function waitsForCredential(row: ServerRow): boolean {
  return row.status === "discovery_pending" && row.discoveryNextStep === "configure_credentials";
}
