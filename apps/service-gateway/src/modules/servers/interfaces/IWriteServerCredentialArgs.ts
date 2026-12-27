import type { IDiscovery } from "../../../interfaces/IDiscovery.ts";
import type { IServerCredential } from "../../../interfaces/IServerCredential.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";

/** What `writeServerCredential` needs. */
export interface IWriteServerCredentialArgs {
  /** The `If-Match` value of the request. */
  readonly ifMatch: string;
  /** The server's OAuth callback URL, part of the `ETag`. */
  readonly redirectUri: string | undefined;
  /** The server's row as it was read before the credential was checked. */
  readonly current: IServerRow;
  /** The requested credential, `null` to remove it. */
  readonly requested: IServerCredential | null;
  /** The discovery with the requested credential; undefined without one. */
  readonly discovery: IDiscovery | undefined;
}
