import type { ConnectionRow, OAuthConnectionClient, OAuthGrantOwner } from "@fundusstack/secrets";
import type { IConnectionTarget } from "../../../interfaces/IConnectionTarget.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";

/** What `exchangeAuthorizationCode` needs: the tenant's client, the server, its target and the grant's owner and row. */
export interface IExchangeAuthorizationCodeArgs {
  /** The tenant's OAuth connection client. */
  readonly oauth: OAuthConnectionClient;
  /** The server the authorization is for. */
  readonly server: IServerRow;
  /** The server's target system. */
  readonly target: IConnectionTarget;
  /** The tenant and the person the grant belongs to. */
  readonly owner: OAuthGrantOwner;
  /** The connection row the grant is bound to. */
  readonly associatedData: ConnectionRow;
  /** The callback's query parameters (`code`, `state`, …). */
  readonly parameters: Readonly<Record<string, unknown>>;
}
