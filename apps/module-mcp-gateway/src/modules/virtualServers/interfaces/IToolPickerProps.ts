import type { IServerTools } from "../../../interfaces/IServerTools.ts";
import type { IUnavailableSelection } from "./IUnavailableSelection.ts";

/** The tools to pick from, the selected ones and how to change the selection. */
export interface IToolPickerProps {
  /** The approved servers with their tools. */
  readonly servers: readonly IServerTools[];
  /** Selected tools that are not among `servers`' tools. */
  readonly unavailable: readonly IUnavailableSelection[];
  /** The ids of the selected tools. */
  readonly selected: ReadonlySet<string>;
  /** Selects or deselects a tool. */
  readonly onToggle: (toolId: string, isSelected: boolean) => void;
}
