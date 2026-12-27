import { resourceMetadata } from "../constants/resourceMetadata.ts";

/**
 * The Protected Resource Metadata URL an upstream server named in its
 * `401` challenge (RFC 9728), for the per-person OAuth flow; `undefined`
 * for any other error. It is upstream-controlled: never log it.
 *
 * @param error - An error of the upstream client, or anything else.
 * @returns The metadata URL kept beside an `upstream_unauthorized` error, else `undefined`.
 */
export function resourceMetadataOf(error: unknown): string | undefined {
  return typeof error === "object" && error !== null ? resourceMetadata.get(error) : undefined;
}
