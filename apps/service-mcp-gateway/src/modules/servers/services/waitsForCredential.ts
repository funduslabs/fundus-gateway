import type { IServerRow } from "../../../interfaces/IServerRow.ts";

/**
 * Whether a server waits for its credential before its tools can be discovered.
 *
 * @param row - The server's row.
 * @returns True when discovery is pending with `configure_credentials` as the next step.
 */
export function waitsForCredential(row: IServerRow): boolean {
  return row.status === "discovery_pending" && row.discoveryNextStep === "configure_credentials";
}
