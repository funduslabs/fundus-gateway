import type { IReidentification, IRevealedReidentification } from "@fundusstack/mcp-gateway-sdk";

/** The approved request the requester reveals, and where the identity goes. */
export interface IReidentificationRevealProps {
  /** The request. */
  readonly request: IReidentification;
  /** Called with the identity once the gateway revealed it; it is kept in the page only, never cached. */
  readonly onRevealed: (revealed: IRevealedReidentification) => void;
}
