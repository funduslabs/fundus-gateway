import { fillPattern } from "../services/fillPattern.ts";
import { isFixedIssuer } from "../services/isFixedIssuer.ts";
import { placeholdersOf } from "../services/placeholdersOf.ts";
import { patternCompiles } from "../services/patternCompiles.ts";
import { templateObjectSchema } from "./templateObjectSchema.ts";

/**
 * A catalog template: everything the platform team needs to
 * register a vendor's MCP server, validated when the service starts.
 */
export const templateSchema = templateObjectSchema.superRefine((template, context) => {
  const scheme = /^https?:\/\//u.exec(template.url.pattern)?.[0];
  const authority =
    scheme === undefined ? "" : (template.url.pattern.slice(scheme.length).split("/")[0] ?? "");
  if (
    scheme === undefined ||
    placeholdersOf(authority).length !== placeholdersOf(template.url.pattern).length
  ) {
    context.addIssue({
      code: "custom",
      path: ["url", "pattern"],
      message:
        "Must start with a literal http:// or https:// and have placeholders only in the host and port.",
    });
  }
  const declared = template.url.variables.map((variable) => variable.name);
  const issuer =
    template.oauth?.authorizationServer.discovery === "issuer"
      ? template.oauth.authorizationServer.issuer
      : "";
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
  if (issuer !== "") {
    // A variable may stand in the issuer's host only when it stands in the server's host too.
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
        [".", ".."].some((value) => new RegExp(`^(?:${variable.pattern})$`, "u").test(value)),
    );
    if (dotSegment !== undefined) {
      context.addIssue({
        code: "custom",
        path: ["url", "variables", template.url.variables.indexOf(dotSegment), "pattern"],
        message: "Must not match . or .. when the variable stands in the issuer.",
      });
    }
    const filled = fillPattern(
      issuer,
      Object.fromEntries(template.url.variables.map((variable) => [variable.name, variable.example])),
    );
    if (!/^https?:\/\//u.test(issuer) || !isFixedIssuer(filled)) {
      context.addIssue({
        code: "custom",
        path: ["oauth", "authorizationServer", "issuer"],
        message:
          "Must start with a literal http:// or https:// and, filled with the examples, be a URL without user info, query, fragment or dot segments.",
      });
    }
  }
  for (const [index, variable] of template.url.variables.entries()) {
    if (
      patternCompiles(variable.pattern) &&
      !new RegExp(`^(?:${variable.pattern})$`, "u").test(variable.example)
    ) {
      context.addIssue({
        code: "custom",
        path: ["url", "variables", index, "example"],
        message: "Must match the variable's pattern.",
      });
    }
  }
  const example = fillPattern(
    template.url.pattern,
    Object.fromEntries(template.url.variables.map((variable) => [variable.name, variable.example])),
  );
  const url = URL.canParse(example) ? new URL(example) : undefined;
  if (
    url === undefined ||
    !["https:", "http:"].includes(url.protocol) ||
    url.username !== "" ||
    url.password !== "" ||
    url.search !== "" ||
    url.hash !== "" ||
    !url.hostname.includes(".")
  ) {
    context.addIssue({
      code: "custom",
      path: ["url", "pattern"],
      message: "Filled with the examples, must be an http(s) URL without user info, query or fragment.",
    });
  }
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
});
