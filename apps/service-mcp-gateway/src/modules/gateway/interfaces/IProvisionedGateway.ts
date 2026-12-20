import type { IGatewayRow } from "./IGatewayRow.ts";

/** A gateway inserted in a tenant transaction, with the relationship write queued for it. */
export interface IProvisionedGateway {
  /** The inserted row. */
  readonly row: IGatewayRow;
  /** The ID of the queued relationship write of its SpiceDB object, applied after the commit. */
  readonly messageId: string | undefined;
}
