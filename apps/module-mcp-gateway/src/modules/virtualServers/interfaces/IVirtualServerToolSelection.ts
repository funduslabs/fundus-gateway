import type { INamedSelection } from "./INamedSelection.ts";
import type { IPickedTool } from "./IPickedTool.ts";
import type { IUnavailableSelection } from "./IUnavailableSelection.ts";
import type { IServerTools } from "../../../interfaces/IServerTools.ts";

/** The tools the form selects, what can be selected and what clients will see. */
export interface IVirtualServerToolSelection {
  /** The selected tools, in the order they were picked. */
  readonly toolIds: readonly string[];
  /** The approved servers with their selectable tools. */
  readonly servers: readonly IServerTools[];
  /** Whether the servers or their tools are still loading. */
  readonly isLoading: boolean;
  /** Whether the servers or their tools cannot be loaded. */
  readonly isError: boolean;
  /** Tools picked here that are no longer selectable. */
  readonly gone: readonly IPickedTool[];
  /** Selected tools that are not among the selectable ones. */
  readonly unavailable: readonly IUnavailableSelection[];
  /** The selected tools with the names clients see. */
  readonly named: readonly INamedSelection[];
  /** The names that more than one selected tool uses. */
  readonly colliding: ReadonlySet<string>;
  /** Selects or deselects a tool. */
  readonly toggle: (toolId: string, isSelected: boolean) => void;
}
