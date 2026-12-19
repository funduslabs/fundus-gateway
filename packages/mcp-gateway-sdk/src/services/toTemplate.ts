import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { isRecord } from "./isRecord.ts";
import { jsonApi } from "./jsonApi.ts";
import type { IResourceAttributes } from "../interfaces/IResourceAttributes.ts";
import type { ITemplate } from "../interfaces/ITemplate.ts";

/** Audiences of a recommendation the client knows. */
const AUDIENCES: readonly unknown[] = ["everyone", "selected_teams"];

/** Whether a value is an array of strings. */
function isStrings(value: unknown): boolean {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

/** Whether a value is a text in English and German. */
function isLocalized(value: unknown): boolean {
  return isRecord(value) && typeof value["en"] === "string" && typeof value["de"] === "string";
}

/** Whether a value is a variable of a template's URL. */
function isUrlVariable(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value["name"] === "string" &&
    typeof value["pattern"] === "string" &&
    typeof value["example"] === "string" &&
    isLocalized(value["label"])
  );
}

/** Whether a value is a recommended permission of a template. */
function isRecommendation(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value["id"] === "string" &&
    AUDIENCES.includes(value["audience"]) &&
    isStrings(value["tools"]) &&
    isLocalized(value["description"])
  );
}

/**
 * Whether a template has what a caller builds a registration from: version,
 * names, URL, credential mode and recommendations.
 */
function isTemplate(
  template: IResourceAttributes,
): template is IResourceAttributes & Omit<ITemplate, "toolDescriptions"> {
  return (
    typeof template["version"] === "number" &&
    typeof template["vendor"] === "string" &&
    typeof template["name"] === "string" &&
    isLocalized(template["description"]) &&
    typeof template["credentialMode"] === "string" &&
    typeof template["suggestedPrefix"] === "string" &&
    isTemplateUrl(template["url"]) &&
    Array.isArray(template["recommendedPermissions"]) &&
    template["recommendedPermissions"].every(isRecommendation)
  );
}

/** Whether a value is the URL of a template: its pattern and its variables. */
function isTemplateUrl(url: unknown): boolean {
  return (
    isRecord(url) &&
    typeof url["pattern"] === "string" &&
    Array.isArray(url["variables"]) &&
    url["variables"].every(isUrlVariable)
  );
}

/** Whether a value is the descriptions of a template's tools: a text in English and German per tool name. */
function isToolDescriptions(value: unknown): value is ITemplate["toolDescriptions"] {
  return isRecord(value) && Object.values(value).every(isLocalized);
}

/**
 * The template of a `templates` resource object. What a caller builds a
 * registration from is checked (version, names, URL, credential mode,
 * recommendations); anything else is a malformed answer of `operation`.
 *
 * @param value - The resource object as the gateway answered it.
 * @param operation - The operation that read it, for the error.
 * @returns The template, or `internal` (`502`) for a malformed answer.
 */
export function toTemplate(value: unknown, operation: string): IResult<ITemplate, ApiError> {
  const templateResource = jsonApi.toResource<IResourceAttributes>(value, {
    operation,
    type: "templates",
  });
  if (!templateResource.isOk) return templateResource;
  const template = templateResource.value;
  if (!isTemplate(template)) return err(jsonApi.malformedAnswer(operation));
  // A gateway before `toolDescriptions` answers without them: none.
  const toolDescriptions = template["toolDescriptions"] === undefined ? {} : template["toolDescriptions"];
  if (!isToolDescriptions(toolDescriptions)) return err(jsonApi.malformedAnswer(operation));
  return ok({ ...template, toolDescriptions });
}
