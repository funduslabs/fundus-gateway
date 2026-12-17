import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { jsonApi } from "../http/jsonApi.ts";
import type { Template } from "../interfaces/Template.ts";

/** Audiences of a recommendation the client knows. */
const AUDIENCES: readonly unknown[] = ["everyone", "selected_teams"];

/** Whether a value is an array of strings. */
function isStrings(value: unknown): boolean {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

/** Whether a value is a text in English and German. */
function isLocalized(value: unknown): boolean {
  const text = value as Record<string, unknown> | null | undefined;
  return (
    typeof text === "object" && text !== null && typeof text.en === "string" && typeof text.de === "string"
  );
}

/**
 * The template of a `templates` resource object. What a caller builds a
 * registration from is checked (version, names, URL, credential mode,
 * recommendations); anything else is a malformed answer of `operation`.
 */
export function toTemplate(value: unknown, operation: string): IResult<Template, ApiError> {
  const templateResource = jsonApi.toResource<Record<string, unknown>>(value, {
    operation,
    type: "templates",
  });
  if (!templateResource.isOk) return templateResource;
  const template = templateResource.value;
  const url = template.url as Record<string, unknown> | null | undefined;
  if (
    typeof template.version !== "number" ||
    typeof template.vendor !== "string" ||
    typeof template.name !== "string" ||
    !isLocalized(template.description) ||
    typeof template.credentialMode !== "string" ||
    typeof template.suggestedPrefix !== "string" ||
    typeof url !== "object" ||
    url === null ||
    typeof url.pattern !== "string" ||
    !Array.isArray(url.variables) ||
    !url.variables.every(
      (variable: unknown) =>
        typeof variable === "object" &&
        variable !== null &&
        typeof (variable as Record<string, unknown>).name === "string" &&
        typeof (variable as Record<string, unknown>).pattern === "string" &&
        typeof (variable as Record<string, unknown>).example === "string" &&
        isLocalized((variable as Record<string, unknown>).label),
    ) ||
    !Array.isArray(template.recommendedPermissions) ||
    !template.recommendedPermissions.every(
      (recommendation: unknown) =>
        typeof recommendation === "object" &&
        recommendation !== null &&
        typeof (recommendation as Record<string, unknown>).id === "string" &&
        AUDIENCES.includes((recommendation as Record<string, unknown>).audience) &&
        isStrings((recommendation as Record<string, unknown>).tools) &&
        isLocalized((recommendation as Record<string, unknown>).description),
    )
  ) {
    return err(jsonApi.malformedAnswer(operation));
  }
  // A gateway before `toolDescriptions` answers without them: none.
  const toolDescriptions = template.toolDescriptions === undefined ? {} : template.toolDescriptions;
  if (
    typeof toolDescriptions !== "object" ||
    toolDescriptions === null ||
    Array.isArray(toolDescriptions) ||
    !Object.values(toolDescriptions).every(isLocalized)
  ) {
    return err(jsonApi.malformedAnswer(operation));
  }
  return ok({ ...template, toolDescriptions } as unknown as Template);
}
