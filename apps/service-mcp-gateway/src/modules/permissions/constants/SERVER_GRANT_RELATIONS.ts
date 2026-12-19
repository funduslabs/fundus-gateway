import type { ACCESSES } from "./ACCESSES.ts";

/** The relation of a server grant in the schema fragment, by access. */
export const SERVER_GRANT_RELATIONS = {
  tools: "tool_grantee",
  prompts: "prompt_grantee",
  resources: "resource_grantee",
  sampling: "sampling_grantee",
} as const satisfies Record<(typeof ACCESSES)[number], string>;
