import type { INamedSelection } from "./INamedSelection.ts";

/** A tool picked in the form, with what the form shows of it. */
export interface IPickedTool extends INamedSelection {
  /** The tool's name on its server. */
  readonly name: string;
}
