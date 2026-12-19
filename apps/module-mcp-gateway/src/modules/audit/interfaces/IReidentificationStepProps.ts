import type { IReidentification, IRevealedReidentification } from "@fundusstack/mcp-gateway-sdk";

/** The re-identification request whose next step is shown, and where a revealed identity goes. */
export interface IReidentificationStepProps {
  /** The request. */
  readonly request: IReidentification;
  /** Called with the identity once the gateway revealed it; it is kept in the page only, never cached. */
  readonly onRevealed: (revealed: IRevealedReidentification) => void;
}
