import type { z } from "zod";
import type { IDiscovery } from "../../../interfaces/IDiscovery.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import type { serversUpdateDocumentSchema } from "../schemas/serversUpdateDocumentSchema.ts";
import type { requestedChangesOf } from "../services/requestedChangesOf.ts";

/** What `writeServerUpdate` needs. */
export interface IWriteServerUpdateArgs {
  /** The server's ID. */
  readonly serverId: string;
  /** The `If-Match` value of the request. */
  readonly ifMatch: string;
  /** The attributes of the update document. */
  readonly attributes: z.output<typeof serversUpdateDocumentSchema>["data"]["attributes"];
  /** The server's row as it was read before the discovery. */
  readonly current: IServerRow;
  /** The changes the request makes to `current`. */
  readonly requested: ReturnType<typeof requestedChangesOf>;
  /** The discovery at a new URL; undefined keeps the URL. */
  readonly discovery: IDiscovery | undefined;
}
