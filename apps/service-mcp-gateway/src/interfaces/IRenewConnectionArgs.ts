import type { IOAuthConnectionClient, IOAuthGrantOwner } from "@fundusstack/server-sdk/secrets";
import type { IConnectionRow } from "./IConnectionRow.ts";
import type { IConnectionServer } from "./IConnectionServer.ts";
import type { IConnectionTarget } from "./IConnectionTarget.ts";
import type { ITransact } from "./ITransact.ts";

/** What `renewConnection` needs: the tenant's client, the server, its target, the grant's owner, the row as read and the transaction runner. */
export interface IRenewConnectionArgs {
  /** The tenant's OAuth connection client. */
  readonly oauth: IOAuthConnectionClient;
  /** The server as the request found it. */
  readonly server: IConnectionServer;
  /** The server's target system as the gateway found it. */
  readonly target: IConnectionTarget;
  /** The tenant and the person the grant belongs to. */
  readonly owner: IOAuthGrantOwner;
  /** The connection's row as it was read before the lock. */
  readonly seen: IConnectionRow;
  /** The transaction runner of the connection's tenant. */
  readonly transact: ITransact;
}
