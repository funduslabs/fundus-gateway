import type { IConsoleArea } from "../../../interfaces/IConsoleArea.ts";

/** Where a step of the tour takes place. */
export interface ITourPage {
  /** The area of the console. */
  readonly area: IConsoleArea;
  /** The page below the area, when it is not the area's own. */
  readonly segment?: string;
  /** The search parameters the page opens with, such as a filter. */
  readonly search?: Readonly<Record<string, string>>;
  /** What a person needs besides `mcp-gateway.use` to see the page. */
  readonly permissions: readonly string[];
}
