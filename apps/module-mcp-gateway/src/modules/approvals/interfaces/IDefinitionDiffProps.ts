import type { IMemberChange } from "./IMemberChange.ts";

/** The changes of a tool definition. */
export interface IDefinitionDiffProps {
  /** The changed members with the diff of their lines. */
  readonly changes: readonly IMemberChange[];
}
