import type { IReidentification } from "@fundusstack/mcp-gateway-sdk";

/** The re-identification request whose decision is shown. */
export interface IReidentificationDecisionSectionProps {
  /** The request. */
  readonly request: IReidentification;
}
