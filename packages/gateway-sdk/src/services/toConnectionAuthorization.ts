import type { IApiError } from "@fundusstack/platform-sdk/api";
import type { IResult } from "@fundusstack/platform-sdk/core";
import { z } from "zod";
import { jsonApi } from "./jsonApi.ts";
import { timestampSchema } from "../schemas/timestampSchema.ts";
import type { IConnectionAuthorization } from "../interfaces/IConnectionAuthorization.ts";

/** Whether a browser may be sent to the URL: HTTPS, or HTTP on loopback for development. */
function isNavigable(text: string): boolean {
  const url = URL.parse(text);
  if (url === null) return false;
  if (url.protocol === "https:") return true;
  return url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
}

/** An authorization with its id: its server, the URL a browser may be sent to and when it expires. */
const connectionAuthorizationSchema: z.ZodType<IConnectionAuthorization> = z.object({
  id: z.string(),
  serverId: z.string(),
  authorizationUrl: z.string().refine(isNavigable),
  expiresAt: timestampSchema,
});

/**
 * The authorization of a `connection-authorizations` resource object; anything else is a malformed answer.
 *
 * @param value - The resource object as the gateway answered it.
 * @returns The authorization with the URL to send the person's browser to, or `internal` (`502`) for a malformed answer.
 */
export function toConnectionAuthorization(value: unknown): IResult<IConnectionAuthorization, IApiError> {
  return jsonApi.toResource(value, {
    operation: "POST /v1/connection-authorizations",
    type: "connection-authorizations",
    schema: connectionAuthorizationSchema,
  });
}
