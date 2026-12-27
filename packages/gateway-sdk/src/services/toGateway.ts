import type { IApiError } from "@fundusstack/platform-sdk/api";
import type { IResult } from "@fundusstack/platform-sdk/core";
import { z } from "zod";
import { jsonApi } from "./jsonApi.ts";
import { timestampSchema } from "../schemas/timestampSchema.ts";
import type { IGateway } from "../interfaces/IGateway.ts";

/** The gateway with its id and when it was created. */
const gatewaySchema: z.ZodType<IGateway> = z.object({ id: z.string(), createdAt: timestampSchema });

/**
 * The gateway of a `gateways` resource object; anything else is a malformed answer.
 *
 * @param value - The resource object as the gateway answered it.
 * @returns The gateway, or `internal` (`502`) for a malformed answer.
 */
export function toGateway(value: unknown): IResult<IGateway, IApiError> {
  return jsonApi.toResource(value, {
    operation: "POST /v1/gateway",
    type: "gateways",
    schema: gatewaySchema,
  });
}
