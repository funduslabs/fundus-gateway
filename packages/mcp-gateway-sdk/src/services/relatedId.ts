import { isRecord } from "./isRecord.ts";

/**
 * The id of a to-one relationship of a JSON:API resource object.
 *
 * @param relationship - The relationship as the gateway answered it.
 * @param type - The JSON:API type its resource identifier must have: `servers`.
 * @returns The id, `null` for empty data, or `undefined` when the relationship is malformed.
 */
export function relatedId(relationship: unknown, type: string): string | null | undefined {
  if (!isRecord(relationship)) return undefined;
  if (relationship["data"] === null) return null;
  const identifier = relationship["data"];
  return isRecord(identifier) && identifier["type"] === type && typeof identifier["id"] === "string"
    ? identifier["id"]
    : undefined;
}
