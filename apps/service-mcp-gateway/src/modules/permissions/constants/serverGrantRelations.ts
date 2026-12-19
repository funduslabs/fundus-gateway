import type { accesses } from "./accesses.ts";

/** The relation of a server grant in the schema fragment, by access. */
export const serverGrantRelations = {
  tools: "tool_grantee",
  prompts: "prompt_grantee",
  resources: "resource_grantee",
  sampling: "sampling_grantee",
} as const satisfies Record<(typeof accesses)[number], string>;
