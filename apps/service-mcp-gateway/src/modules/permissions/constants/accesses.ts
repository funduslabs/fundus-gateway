/**
 * What a grant gives: the tools, prompts or resources of a
 * server, or answering its sampling requests. A grant on a tool gives
 * `tools` only.
 */
export const accesses = ["tools", "prompts", "resources", "sampling"] as const;
