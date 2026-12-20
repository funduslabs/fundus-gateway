import type { IApiError } from "@fundusstack/api-client";
import type { IResult } from "@fundusstack/core";
import { z } from "zod";
import { jsonApi } from "./jsonApi.ts";
import { timestampSchema } from "../schemas/timestampSchema.ts";
import { uncheckedSchema } from "../schemas/uncheckedSchema.ts";
import type { IServer } from "../interfaces/IServer.ts";

/**
 * The attributes of a server with its id: everything a caller decides on
 * (owner, status, times) is checked. A gateway before catalog templates
 * does not send `template`; one before observe mode does not send
 * `isObserved`: it enforces every server.
 */
const serverSchema: z.ZodType<IServer> = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  url: z.string(),
  prefix: z.string(),
  owner: z.object({ type: z.enum(["user", "team"]), id: z.string() }),
  credentialMode: z.enum(["none", "secret_reference", "dynamic_secret", "stored_secret", "oauth_per_person"]),
  status: z.enum(["discovery_pending", "pending_approval", "approved", "rejected", "blocked"]),
  isObserved: z.boolean().default(false),
  discoveryNextStep: z.enum(["connect_account", "configure_credentials"]).nullable(),
  discoveredAt: timestampSchema.nullable(),
  statusReason: uncheckedSchema<IServer["statusReason"]>(),
  template: z.object({ id: z.string(), version: z.number() }).nullable().default(null),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

/**
 * The server of a `servers` resource object. Every attribute a caller
 * decides on is checked (owner, status, times); anything else is a
 * malformed answer of `operation`.
 *
 * @param value - The resource object as the gateway answered it.
 * @param operation - The operation that read it, for the error.
 * @returns The server, or `internal` (`502`) for a malformed answer.
 */
export function toServer(value: unknown, operation: string): IResult<IServer, IApiError> {
  return jsonApi.toResource(value, { operation, type: "servers", schema: serverSchema });
}
