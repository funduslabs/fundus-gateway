import { createValidationError } from "@funduslabs/server";
import type { Template } from "../interfaces/Template.ts";
import type { TemplateCatalog } from "../interfaces/TemplateCatalog.ts";
import type { TemplateRegistration } from "../interfaces/TemplateRegistration.ts";
import { urlVariableCharacters } from "../templateConstants.ts";
import { fillPattern } from "./fillPattern.ts";
import { isFixedIssuer } from "./isFixedIssuer.ts";

/** The `400` of a template reference that does not fit the template, at the member it names. */
function invalid(path: readonly string[], message: string): Error {
  return createValidationError({
    location: "body",
    issues: [{ message, path: ["data", "attributes", "template", ...path] }],
  });
}

/**
 * What registering from a template takes from it (ADR 0010 §5): the URL,
 * its pattern filled with the given variables, the credential mode with
 * its OAuth setup (a fixed issuer filled the same way, and the scopes, ADR
 * 0025 §1), the template's id and version, and the defaults of name, English description
 * and prefix. An unknown template, a missing, undeclared or invalid
 * variable is a `400` at `/data/attributes/template/…`. A variable holds
 * only letters, digits, `.` and `-` and must match its pattern, so it can
 * change nothing but the parts the template leaves open.
 */
export function resolveTemplateRegistration(
  catalog: TemplateCatalog,
  reference: { readonly id: string; readonly variables: Readonly<Record<string, string>> },
): TemplateRegistration {
  const template: Template | undefined = catalog.get(reference.id);
  if (template === undefined) throw invalid(["id"], "Must be the id of a template of the catalog.");
  const declared = new Set(template.url.variables.map((variable) => variable.name));
  for (const name of Object.keys(reference.variables)) {
    if (!declared.has(name)) throw invalid(["variables", name], "Is not a variable of the template.");
  }
  for (const variable of template.url.variables) {
    const value = Object.hasOwn(reference.variables, variable.name)
      ? reference.variables[variable.name]
      : undefined;
    if (value === undefined) throw invalid(["variables", variable.name], "Is required by the template.");
    if (!urlVariableCharacters.test(value) || !new RegExp(`^(?:${variable.pattern})$`, "u").test(value)) {
      throw invalid(["variables", variable.name], `Must match ${variable.pattern}.`);
    }
  }
  const url = fillPattern(template.url.pattern, reference.variables);
  // Placeholders sit in the host and port only (templateSchema), and values hold no `/`, `@`, `?` or `#`;
  // the filled URL must keep the path of the template filled with its examples, validated at start.
  const example = fillPattern(
    template.url.pattern,
    Object.fromEntries(template.url.variables.map((variable) => [variable.name, variable.example])),
  );
  if (!URL.canParse(url) || new URL(url).pathname !== new URL(example).pathname) {
    throw invalid(["variables"], "Must give a valid host and port.");
  }
  const { oauth } = template;
  const issuer =
    oauth?.authorizationServer.discovery === "issuer"
      ? fillPattern(oauth.authorizationServer.issuer, reference.variables)
      : null;
  // The values passed their patterns and characters; the filled issuer must still stay as written.
  if (issuer !== null && !isFixedIssuer(issuer)) throw invalid(["variables"], "Must give a valid issuer.");
  return {
    url,
    credentialMode: template.credentialMode,
    oauth:
      oauth === null
        ? null
        : {
            issuer,
            scopes: oauth.scopes.length === 0 ? null : oauth.scopes,
          },
    name: template.name,
    description: template.description.en,
    prefix: template.suggestedPrefix,
    template: { id: template.id, version: template.version },
  };
}
