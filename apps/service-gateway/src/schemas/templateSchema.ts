import type { z } from "zod";
import type { ITemplateFields } from "../interfaces/ITemplateFields.ts";
import { fillPattern } from "../services/fillPattern.ts";
import { isFixedIssuer } from "../services/isFixedIssuer.ts";
import { placeholdersOf } from "../services/placeholdersOf.ts";
import { patternCompiles } from "../services/patternCompiles.ts";
import { templateObjectSchema } from "./templateObjectSchema.ts";

/**
 * The template's URL pattern filled with the variables' examples.
 *
 * @param template - The template.
 * @param pattern - The pattern to fill.
 * @returns The filled pattern.
 */
function filledWithExamples(template: ITemplateFields, pattern: string): string {
  return fillPattern(
    pattern,
    Object.fromEntries(template.url.variables.map((variable) => [variable.name, variable.example])),
  );
}

/**
 * Whether a variable's pattern matches a value whole.
 *
 * @param pattern - The variable's pattern.
 * @param value - The value.
 * @returns Whether it matches.
 */
function matchesWhole(pattern: string, value: string): boolean {
  return new RegExp(`^(?:${pattern})$`, "u").test(value);
}

/**
 * The URL pattern starts with a literal scheme and has placeholders only in the host and port.
 *
 * @param template - The template.
 * @param context - The refinement's context, which takes the issues.
 */
function checkUrlAuthority(template: ITemplateFields, context: z.RefinementCtx): void {
  const scheme = /^https?:\/\//u.exec(template.url.pattern)?.[0];
  const authority =
    scheme === undefined ? "" : (template.url.pattern.slice(scheme.length).split("/")[0] ?? "");
  if (
    scheme !== undefined &&
    placeholdersOf(authority).length === placeholdersOf(template.url.pattern).length
  ) {
    return;
  }
  context.addIssue({
    code: "custom",
    path: ["url", "pattern"],
    message: "Must start with a literal http:// or https:// and have placeholders only in the host and port.",
  });
}

/**
 * The variables have unique names, each is used, and every placeholder of the URL and the issuer is declared.
 *
 * @param template - The template.
 * @param context - The refinement's context, which takes the issues.
 * @param issuer - The fixed issuer's pattern, empty without one.
 */
function checkVariablesDeclared(template: ITemplateFields, context: z.RefinementCtx, issuer: string): void {
  const declared = template.url.variables.map((variable) => variable.name);
  const used = [...placeholdersOf(template.url.pattern), ...placeholdersOf(issuer)];
  if (new Set(declared).size !== declared.length) {
    context.addIssue({ code: "custom", path: ["url", "variables"], message: "Names must be unique." });
  }
  if (declared.some((name) => !used.includes(name)) || used.some((name) => !declared.includes(name))) {
    context.addIssue({
      code: "custom",
      path: ["url", "pattern"],
      message: "Every placeholder must be declared in url.variables and every variable used.",
    });
  }
}

/**
 * The fixed issuer: a variable stands in its host only when it stands in the
 * server's host too, no variable of it matches `.` or `..`, and filled with
 * the examples it is a URL without user info, query, fragment or dot segments.
 *
 * @param template - The template.
 * @param context - The refinement's context, which takes the issues.
 * @param issuer - The fixed issuer's pattern.
 */
function checkIssuer(template: ITemplateFields, context: z.RefinementCtx, issuer: string): void {
  const authority = /^https?:\/\/([^/?#]*)/u.exec(issuer)?.[1] ?? "";
  if (placeholdersOf(authority).some((name) => !placeholdersOf(template.url.pattern).includes(name))) {
    context.addIssue({
      code: "custom",
      path: ["oauth", "authorizationServer", "issuer"],
      message: "Must have in its host only placeholders that stand in url.pattern too.",
    });
  }
  const dotSegment = template.url.variables.find(
    (variable) =>
      placeholdersOf(issuer).includes(variable.name) &&
      patternCompiles(variable.pattern) &&
      [".", ".."].some((value) => matchesWhole(variable.pattern, value)),
  );
  if (dotSegment !== undefined) {
    context.addIssue({
      code: "custom",
      path: ["url", "variables", template.url.variables.indexOf(dotSegment), "pattern"],
      message: "Must not match . or .. when the variable stands in the issuer.",
    });
  }
  if (/^https?:\/\//u.test(issuer) && isFixedIssuer(filledWithExamples(template, issuer))) return;
  context.addIssue({
    code: "custom",
    path: ["oauth", "authorizationServer", "issuer"],
    message:
      "Must start with a literal http:// or https:// and, filled with the examples, be a URL without user info, query, fragment or dot segments.",
  });
}

/**
 * Whether a URL is an http(s) URL with a dotted host and without user info, query or fragment.
 *
 * @param url - The URL, if it parsed.
 * @returns Whether it is such a URL.
 */
function isPlainHttpUrl(url: URL | undefined): boolean {
  if (url === undefined || !["https:", "http:"].includes(url.protocol)) return false;
  if (url.username !== "" || url.password !== "") return false;
  return url.search === "" && url.hash === "" && url.hostname.includes(".");
}

/**
 * Every example matches its variable's pattern, and the URL filled with the examples is a plain http(s) URL.
 *
 * @param template - The template.
 * @param context - The refinement's context, which takes the issues.
 */
function checkExamples(template: ITemplateFields, context: z.RefinementCtx): void {
  for (const [index, variable] of template.url.variables.entries()) {
    if (!patternCompiles(variable.pattern) || matchesWhole(variable.pattern, variable.example)) continue;
    context.addIssue({
      code: "custom",
      path: ["url", "variables", index, "example"],
      message: "Must match the variable's pattern.",
    });
  }
  const example = filledWithExamples(template, template.url.pattern);
  if (isPlainHttpUrl(URL.canParse(example) ? new URL(example) : undefined)) return;
  context.addIssue({
    code: "custom",
    path: ["url", "pattern"],
    message: "Filled with the examples, must be an http(s) URL without user info, query or fragment.",
  });
}

/**
 * OAuth is set exactly for `oauth_per_person`, and the recommended permissions have unique ids.
 *
 * @param template - The template.
 * @param context - The refinement's context, which takes the issues.
 */
function checkOauthAndRecommendations(template: ITemplateFields, context: z.RefinementCtx): void {
  if ((template.credentialMode === "oauth_per_person") !== (template.oauth !== null)) {
    context.addIssue({
      code: "custom",
      path: ["oauth"],
      message: "Must be set exactly when the credential mode is oauth_per_person.",
    });
  }
  const ids = template.recommendedPermissions.map((recommendation) => recommendation.id);
  if (new Set(ids).size !== ids.length) {
    context.addIssue({ code: "custom", path: ["recommendedPermissions"], message: "Ids must be unique." });
  }
}

/**
 * A catalog template: everything the platform team needs to
 * register a vendor's MCP server, validated when the service starts.
 */
export const templateSchema = templateObjectSchema.superRefine((template, context) => {
  checkUrlAuthority(template, context);
  const issuer =
    template.oauth?.authorizationServer.discovery === "issuer"
      ? template.oauth.authorizationServer.issuer
      : "";
  checkVariablesDeclared(template, context, issuer);
  // A variable may stand in the issuer's host only when it stands in the server's host too.
  if (issuer !== "") checkIssuer(template, context, issuer);
  checkExamples(template, context);
  checkOauthAndRecommendations(template, context);
});
