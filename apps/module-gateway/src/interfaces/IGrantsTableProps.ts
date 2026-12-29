import type { IPermission, IServer, ITool } from "@fundusstack/gateway-sdk";
import type { ReactNode } from "react";

/** The grants to show, how to name what they are on, and the table's texts. */
export interface IGrantsTableProps {
  /** The grants, one row each. */
  readonly grants: readonly IPermission[];
  /** The caption of the table. */
  readonly caption: string;
  /** The tools the grants may name, to show them by name. */
  readonly tools: readonly Pick<ITool, "id" | "exposedName">[];
  /** With servers, a column names each grant's server and links to who has access to it. */
  readonly servers?: readonly Pick<IServer, "id" | "name">[] | undefined;
  /** Whether the grants are still loading. */
  readonly isLoading?: boolean;
  /** Shown when there is no grant. */
  readonly empty: ReactNode;
}
