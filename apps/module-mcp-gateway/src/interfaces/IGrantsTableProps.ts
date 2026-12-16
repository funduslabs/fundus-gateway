import type { Permission, Server, Tool } from "@fundusstack/mcp-gateway-sdk";

/** The grants to show, how to name what they are on, and the table's texts. */
export interface IGrantsTableProps {
  /** The grants, one row each. */
  readonly grants: readonly Permission[];
  /** The caption of the table. */
  readonly caption: string;
  /** The tools the grants may name, to show them by name. */
  readonly tools: readonly Pick<Tool, "id" | "exposedName">[];
  /** With servers, a column names each grant's server and links to who has access to it. */
  readonly servers?: readonly Pick<Server, "id" | "name">[] | undefined;
  /** Whether the grants are still loading. */
  readonly isLoading?: boolean;
  /** Shown when there is no grant. */
  readonly empty: string;
}
