import { apiErrorOf } from "@fundusstack/mcp-gateway-sdk/react";

/**
 * The JSON pointer of the first error of a refused request (`source.pointer`), or `""`.
 * @param error The error of the request.
 * @returns The pointer, or `""`.
 */
export function errorPointerOf(error: unknown): string {
  const source: unknown = apiErrorOf(error)?.errors[0]?.source;
  if (typeof source !== "object" || source === null || !("pointer" in source)) return "";
  return typeof source.pointer === "string" ? source.pointer : "";
}
