import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { isRecord } from "./isRecord.ts";
import { jsonApi } from "./jsonApi.ts";
import type { IRecommendedPermission } from "../interfaces/IRecommendedPermission.ts";
import type { IResourceAttributes } from "../interfaces/IResourceAttributes.ts";

/** The operation `toRecommendedPermission` reads, for errors. */
const OPERATION = "GET /v1/servers/{id}/recommended-permissions";

/** Audiences of a recommendation the client knows. */
const AUDIENCES: readonly unknown[] = ["everyone", "selected_teams"];

/** Whether a value is a non-empty text in English and German. */
function isLocalized(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value["en"] === "string" &&
    value["en"] !== "" &&
    typeof value["de"] === "string" &&
    value["de"] !== ""
  );
}

/** Whether a value is a tool a recommendation names. */
function isRecommendedTool(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value["id"] === "string" &&
    typeof value["name"] === "string" &&
    typeof value["exposedName"] === "string"
  );
}

/** Whether the attributes of a recommendation hold its template, audience and tools. */
function isRecommendation(
  recommendation: IResourceAttributes,
): recommendation is IResourceAttributes & IRecommendedPermission {
  return (
    typeof recommendation.recommendation === "string" &&
    typeof recommendation.templateId === "string" &&
    isLocalized(recommendation.description) &&
    typeof recommendation.templateVersion === "number" &&
    AUDIENCES.includes(recommendation.audience) &&
    Array.isArray(recommendation.tools) &&
    recommendation.tools.every(isRecommendedTool) &&
    Array.isArray(recommendation.missingTools) &&
    recommendation.missingTools.every((name: unknown) => typeof name === "string")
  );
}

/**
 * The recommendation of a `recommended-permissions` resource object; one without its tools is a malformed answer.
 *
 * @param value - The resource object as the gateway answered it.
 * @returns The recommendation, or `internal` (`502`) for a malformed answer.
 */
export function toRecommendedPermission(value: unknown): IResult<IRecommendedPermission, ApiError> {
  const recommendationResource = jsonApi.toResource<IResourceAttributes>(value, {
    operation: OPERATION,
    type: "recommended-permissions",
  });
  if (!recommendationResource.isOk) return recommendationResource;
  const recommendation = recommendationResource.value;
  if (!isRecommendation(recommendation)) return err(jsonApi.malformedAnswer(OPERATION));
  return ok(recommendation);
}
