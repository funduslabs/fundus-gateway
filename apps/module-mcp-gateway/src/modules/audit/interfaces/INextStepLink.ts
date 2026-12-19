import type { IConsoleArea } from "../../../interfaces/IConsoleArea.ts";

/** A link of a next step: where it goes, and who may open that page (any of the permissions). */
export interface INextStepLink {
  /** The area the link goes to. */
  readonly area: IConsoleArea;
  /** The segments of the path below the area. */
  readonly segments: readonly string[];
  /** The key of the link's text, below `pages.audit.detail`. */
  readonly key: string;
  /** The permissions of which any opens the page. */
  readonly permissions: readonly string[];
}
