/**
 * The ZedToken of the gateway object's last relationship write.
 */
export interface GatewayZedTokenInput {
  /** The gateway's id (the tenant id). */
  readonly id: string;
  /** The `Fundus-ZedToken` of the write. */
  readonly zedToken: string;
}
