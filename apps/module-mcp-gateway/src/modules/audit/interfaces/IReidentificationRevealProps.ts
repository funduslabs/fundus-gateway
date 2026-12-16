import type { Reidentification, RevealedReidentification } from "@fundusstack/mcp-gateway-sdk";

/** The approved request the requester reveals, and where the identity goes. */
export interface IReidentificationRevealProps {
  /** The request. */
  readonly request: Reidentification;
  /** Called with the identity once the gateway revealed it; it is kept in the page only, never cached. */
  readonly onRevealed: (revealed: RevealedReidentification) => void;
}
