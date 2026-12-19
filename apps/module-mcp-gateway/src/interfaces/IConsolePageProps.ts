import type { ReactNode } from "react";
import type { IConsoleArea } from "./IConsoleArea.ts";

/** The area of a console page, its texts, actions and content. */
export interface IConsolePageProps {
  /** The area the page belongs to; its permission decides what is shown. */
  readonly area: IConsoleArea;
  /** Key of the page's texts: `pages.<key>.title` and `pages.<key>.description`. */
  readonly textKey: string;
  /** Replaces the title of `textKey`, e.g. with the name of the object the page shows. */
  readonly title?: ReactNode;
  /** Replaces the description of `textKey`. */
  readonly description?: ReactNode;
  /** The page's actions, right of the title. */
  readonly actions?: ReactNode;
  /** Above the title, usually a `Breadcrumb`. */
  readonly breadcrumb?: ReactNode;
  /** The page's content. */
  readonly children?: ReactNode;
  /**
   * Opens the page to anyone holding one of these permissions instead of
   * the area's, e.g. a server's page also to approvers, who block it.
   */
  readonly anyPermission?: readonly string[];
  /** Permissions the page needs on top of the area's (or `anyPermission`), every one of them. */
  readonly allPermissions?: readonly string[];
}
