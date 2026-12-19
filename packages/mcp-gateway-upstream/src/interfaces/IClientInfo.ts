/** How the gateway names itself to upstream servers (`_meta` `clientInfo`). */
export interface IClientInfo {
  /** The gateway's name, as upstream servers show it. */
  readonly name: string;
  /** The gateway's version, of its package. */
  readonly version: string;
}
