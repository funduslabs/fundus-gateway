import type { IRevealedReidentification } from "@fundusstack/gateway-sdk";

/** The identity the gateway revealed. */
export interface IReidentificationRevealedIdentityProps {
  /** The identity with its request. */
  readonly revealed: IRevealedReidentification;
}
