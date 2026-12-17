import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { jsonApi } from "../http/jsonApi.ts";
import type { RecommendedPermission } from "../interfaces/RecommendedPermission.ts";

/** The operation `toRecommendedPermission` reads, for errors. */
const operation = "GET /v1/servers/{id}/recommended-permissions";

/** Audiences of a recommendation the client knows. */
const AUDIENCES: readonly unknown[] = ["everyone", "selected_teams"];

/** Whether a value is a non-empty text in English and German. */
function isLocalized(value: unknown): boolean {
  const text = value as Record<string, unknown> | null | undefined;
  return (
    typeof text === "object" &&
    text !== null &&
    typeof text.en === "string" &&
    text.en !== "" &&
    typeof text.de === "string" &&
    text.de !== ""
  );
}

/** The recommendation of a `recommended-permissions` resource object; one without its tools is a malformed answer. */
export function toRecommendedPermission(value: unknown): IResult<RecommendedPermission, ApiError> {
  const recommendationResource = jsonApi.toResource<Record<string, unknown>>(value, {
    operation,
    type: "recommended-permissions",
  });
  if (!recommendationResource.isOk) return recommendationResource;
  const recommendation = recommendationResource.value;
  if (
    typeof recommendation.recommendation !== "string" ||
    typeof recommendation.templateId !== "string" ||
    !isLocalized(recommendation.description) ||
    typeof recommendation.templateVersion !== "number" ||
    !AUDIENCES.includes(recommendation.audience) ||
    !Array.isArray(recommendation.tools) ||
    !recommendation.tools.every(
      (tool: unknown) =>
        typeof tool === "object" &&
        tool !== null &&
        typeof (tool as Record<string, unknown>).id === "string" &&
        typeof (tool as Record<string, unknown>).name === "string" &&
        typeof (tool as Record<string, unknown>).exposedName === "string",
    ) ||
    !Array.isArray(recommendation.missingTools) ||
    !recommendation.missingTools.every((name: unknown) => typeof name === "string")
  ) {
    return err(jsonApi.malformedAnswer(operation));
  }
  return ok(recommendation as unknown as RecommendedPermission);
}
