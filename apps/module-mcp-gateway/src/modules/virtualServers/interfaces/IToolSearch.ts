import type { IServerTools } from "../../../interfaces/IServerTools.ts";

/** The tool picker's search and what it finds. */
export interface IToolSearch {
  /** The search as typed. */
  readonly search: string;
  /** Changes the search. */
  readonly setSearch: (search: string) => void;
  /** The servers with matching tools, each with only those tools. */
  readonly groups: readonly IServerTools[];
}
