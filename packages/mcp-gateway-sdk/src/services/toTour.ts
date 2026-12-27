import type { IApiError } from "@fundusstack/platform-sdk/api";
import type { IResult } from "@fundusstack/platform-sdk/core";
import { z } from "zod";
import type { ITour } from "../interfaces/ITour.ts";
import { jsonApi } from "./jsonApi.ts";

/** The attributes of a tour with its id. */
const tourSchema: z.ZodType<ITour> = z.object({
  id: z.string(),
  status: z.enum(["not_started", "running", "left", "finished"]),
  focus: z.enum(["general", "architecture", "security", "compliance"]).nullable(),
  step: z
    .enum([
      "overview",
      "approvals",
      "stopped",
      "servers",
      "bundles",
      "access",
      "blocked",
      "observed",
      "pseudonyms",
      "denied",
      "reidentifications",
      "call",
      "proof",
    ])
    .nullable(),
  call: z.enum(["none", "client", "browser"]),
});

/**
 * The tour of a `tours` resource object; anything else is a malformed answer of `operation`.
 *
 * @param value - The resource object as the gateway answered it.
 * @param operation - The operation that read it, for the error.
 * @returns The tour, or `internal` (`502`) for a malformed answer.
 */
export function toTour(value: unknown, operation: string): IResult<ITour, IApiError> {
  return jsonApi.toResource(value, { operation, type: "tours", schema: tourSchema });
}
