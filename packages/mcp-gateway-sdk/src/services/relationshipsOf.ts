import { isRecord } from "./isRecord.ts";

/**
 * The `relationships` of a JSON:API resource object, which `jsonApi.toResource` drops.
 *
 * @param value - The resource object as the gateway answered it.
 * @returns Its relationships by name; none when it has none or is no object.
 */
export function relationshipsOf(value: unknown): Readonly<Record<string, unknown>> {
  return isRecord(value) && isRecord(value["relationships"]) ? value["relationships"] : {};
}
