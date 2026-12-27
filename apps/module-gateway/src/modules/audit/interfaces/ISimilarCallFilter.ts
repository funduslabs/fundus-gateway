import type { IAuditSearch } from "../../../interfaces/IAuditSearch.ts";

/** A filter to calls like a record: by its virtual server, its server or its tool. */
export interface ISimilarCallFilter {
  /** What the filter narrows by. */
  readonly key: "virtualServer" | "server" | "tool";
  /** The record's id of it. */
  readonly value: string;
  /** The explorer's state with the filter. */
  readonly next: IAuditSearch;
}
