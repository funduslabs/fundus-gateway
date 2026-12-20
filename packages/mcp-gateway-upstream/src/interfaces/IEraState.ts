import type { ILegacySessions } from "./ILegacySessions.ts";

/** What the upstream client knows about the era of each server (`createEraRouter`). */
export interface IEraState {
  /** The sessions with legacy servers. */
  readonly sessions: ILegacySessions;
  /** The era of each server URL, as far as it is known. */
  readonly eras: Map<string, "modern" | "legacy">;
}
