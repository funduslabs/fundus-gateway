import type { idPrefixes } from "../idPrefixes.ts";

/** One of the gateway's {@link idPrefixes}. */
export type IdPrefix = (typeof idPrefixes)[keyof typeof idPrefixes];
