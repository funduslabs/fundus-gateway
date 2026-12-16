import type { MemberChange } from "./MemberChange.ts";

/** The changes of a tool definition. */
export interface IDefinitionDiffProps {
  /** The changed members with the diff of their lines. */
  readonly changes: readonly MemberChange[];
}
