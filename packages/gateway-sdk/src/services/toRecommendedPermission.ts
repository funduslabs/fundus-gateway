import type { IApiError } from "@fundusstack/platform-sdk/api";
import type { IResult } from "@fundusstack/platform-sdk/core";
import { z } from "zod";
import { jsonApi } from "./jsonApi.ts";
import type { IRecommendedPermission } from "../interfaces/IRecommendedPermission.ts";

/** A recommendation with its id: its template, its description in English and German, its audience and tools. */
const recommendedPermissionSchema: z.ZodType<IRecommendedPermission> = z.object({
  id: z.string(),
  recommendation: z.string(),
  templateId: z.string(),
  templateVersion: z.number(),
  audience: z.enum(["everyone", "selected_teams"]),
  description: z.object({ en: z.string().min(1), de: z.string().min(1) }),
  tools: z.array(z.object({ id: z.string(), name: z.string(), exposedName: z.string() })),
  missingTools: z.array(z.string()),
});

/**
 * The recommendation of a `recommended-permissions` resource object; one without its tools is a malformed answer.
 *
 * @param value - The resource object as the gateway answered it.
 * @returns The recommendation, or `internal` (`502`) for a malformed answer.
 */
export function toRecommendedPermission(value: unknown): IResult<IRecommendedPermission, IApiError> {
  return jsonApi.toResource(value, {
    operation: "GET /v1/servers/{id}/recommended-permissions",
    type: "recommended-permissions",
    schema: recommendedPermissionSchema,
  });
}
