import type { IApiError } from "@fundusstack/platform-sdk/api";
import type { IResult } from "@fundusstack/platform-sdk/core";
import { z } from "zod";
import type { IToolCallTotals } from "../interfaces/IToolCallTotals.ts";
import { jsonApi } from "./jsonApi.ts";

/** A number of calls. */
const callsSchema = z.int().nonnegative();

/** The day and its totals, all three or none. */
const toolCallTotalsSchema: z.ZodType<IToolCallTotals> = z.object({
  date: z.string(),
  totals: z.object({ successful: callsSchema, failed: callsSchema, blocked: callsSchema }).nullable(),
});

/**
 * The totals of a `tool-call-totals` resource object.
 *
 * @param value - The resource object as the gateway answered it.
 * @returns The day with its totals, or `internal` (`502`) for a malformed answer.
 */
export function toToolCallTotals(value: unknown): IResult<IToolCallTotals, IApiError> {
  return jsonApi.toResource(value, {
    operation: "POST /v1/gateways/{id}/count-tool-calls",
    type: "tool-call-totals",
    schema: toolCallTotalsSchema,
  });
}
