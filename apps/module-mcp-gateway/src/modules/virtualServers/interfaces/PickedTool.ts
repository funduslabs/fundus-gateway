import type { NamedSelection } from "./NamedSelection.ts";

/** A tool picked in the form, with what the form shows of it. */
export interface PickedTool extends NamedSelection {
  /** The tool's name on its server. */
  readonly name: string;
}
