import type { IServerRow } from "../../../interfaces/IServerRow.ts";

/** Whether a server waits for its credential before its tools can be discovered. */
export function waitsForCredential(row: IServerRow): boolean {
  return row.status === "discovery_pending" && row.discoveryNextStep === "configure_credentials";
}
