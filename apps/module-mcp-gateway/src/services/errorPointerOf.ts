import { isFundusError } from "./isFundusError.ts";

/**
 * The JSON pointer of the first error of a refused request (`source.pointer`), or `""`.
 * @param error The error of the request.
 * @returns The pointer, or `""`.
 */
export function errorPointerOf(error: unknown): string {
  if (!isFundusError(error)) return "";
  const errors = (error.details as { errors?: { source?: { pointer?: unknown } }[] } | undefined)?.errors;
  const pointer = errors?.[0]?.source?.pointer;
  return typeof pointer === "string" ? pointer : "";
}
