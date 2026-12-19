import type { IReidentification } from "@fundusstack/mcp-gateway-sdk";

/** The re-identification request whose requester, reason and calls are shown. */
export interface IReidentificationRequestSectionProps {
  /** The request. */
  readonly request: IReidentification;
}
