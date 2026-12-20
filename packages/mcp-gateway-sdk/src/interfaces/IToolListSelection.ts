import type { ISortedListSelection } from "@fundusstack/api-client";

/** Input of the tool list of a server: `sort` (field `name`) and the page size; tools have no filter. */
export type IToolListSelection = Pick<ISortedListSelection<object>, "sort" | "pageSize">;
