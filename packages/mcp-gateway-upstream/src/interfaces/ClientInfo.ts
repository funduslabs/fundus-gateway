/** How the gateway names itself to upstream servers (`_meta` `clientInfo`). */
export interface ClientInfo {
  readonly name: string;
  readonly version: string;
}
