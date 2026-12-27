import type { IApiError } from "@fundusstack/platform-sdk/api";
import type { IResult } from "@fundusstack/platform-sdk/core";
import { z } from "zod";
import type { ICredentialMode } from "../interfaces/ICredentialMode.ts";
import { jsonApi } from "./jsonApi.ts";

/** A credential mode with its id; a mode of a newer gateway is kept, as the caller offers only those it knows. */
const credentialModeSchema: z.ZodType<ICredentialMode> = z.object({
  id: z.custom<ICredentialMode["id"]>((mode) => typeof mode === "string"),
});

/**
 * The credential mode of a `credential-modes` resource object; anything
 * else is a malformed answer.
 *
 * @param value - The resource object as the gateway answered it.
 * @param operation - The operation that read it, for the error.
 * @returns The credential mode, or `internal` (`502`) for a malformed answer.
 */
export function toCredentialMode(value: unknown, operation: string): IResult<ICredentialMode, IApiError> {
  return jsonApi.toResource(value, { operation, type: "credential-modes", schema: credentialModeSchema });
}
