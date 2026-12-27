import type { IReidentification } from "@fundusstack/gateway-sdk";

/** The re-identification request the second person decides. */
export interface IReidentificationDecideProps {
  /** The request. */
  readonly request: IReidentification;
}
