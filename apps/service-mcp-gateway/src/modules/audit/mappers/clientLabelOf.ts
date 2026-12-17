/**
 * The label the audit API names a client by, "Client <number>", from its
 * number in the tenant; `null` for a call without a client. Never derived
 * from the client's id or registered name.
 */
export function clientLabelOf(clientNumber: number | null): string | null {
  return clientNumber === null ? null : `Client ${clientNumber}`;
}
