/** Most bytes of a pinned schema. */
const MAX_SCHEMA_BYTES = 256 * 1024;

/** Most levels of nesting of a pinned schema. */
const MAX_SCHEMA_DEPTH = 32;

/** Whether a JSON value nests deeper than `limit` levels of objects and arrays. */
function nestsDeeperThan(value: unknown, limit: number): boolean {
  if (typeof value !== "object" || value === null) return false;
  if (limit === 0) return true;
  return Object.values(value).some((member) => nestsDeeperThan(member, limit - 1));
}

/**
 * Whether a tool definition can be pinned: its input and
 * output schemas are untrusted input, at most 256 KB and 32 levels deep
 * each, or approval is refused.
 *
 * @param definition - The tool's listed definition, with its optional `inputSchema` and `outputSchema`.
 * @returns True when each present schema is within the size and nesting limits.
 */
export function isPinnableDefinition(definition: Readonly<Record<string, unknown>>): boolean {
  return ["inputSchema", "outputSchema"].every((member) => {
    const schema = definition[member];
    if (schema === undefined) return true;
    return (
      Buffer.byteLength(JSON.stringify(schema), "utf8") <= MAX_SCHEMA_BYTES &&
      !nestsDeeperThan(schema, MAX_SCHEMA_DEPTH)
    );
  });
}
