import type { IReidentification } from "@fundusstack/mcp-gateway-sdk";

/** The re-identification request the second person decides. */
export interface IReidentificationDecideProps {
  /** The request. */
  readonly request: IReidentification;
}
