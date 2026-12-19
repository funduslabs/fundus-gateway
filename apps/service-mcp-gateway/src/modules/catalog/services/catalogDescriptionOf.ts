import type { ITemplateCatalog } from "../../../interfaces/ITemplateCatalog.ts";
import type { ICatalogDescription } from "../interfaces/ICatalogDescription.ts";
import type { ICatalogToolRow } from "../interfaces/ICatalogToolRow.ts";

/** A non-blank string field of a tool definition. */
function textOf(definition: Record<string, unknown>, field: string): string | undefined {
  const value = definition[field];
  return typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;
}

/**
 * The catalog description of a tool: the template's text for
 * the tool in English and German, else the tool's own description as its
 * server lists it, else its server's description from the template, else
 * the server's description as registered. A text of the server has one
 * language, so it stands for both.
 *
 * @param tool - The catalog tool with its definition, template ID and server description.
 * @param templates - The catalog templates, to look up the tool's server template.
 * @returns The English and German description and whether it comes from the template or the server.
 */
export function catalogDescriptionOf(
  tool: ICatalogToolRow,
  templates: ITemplateCatalog,
): ICatalogDescription {
  const template = tool.templateId === null ? undefined : templates.get(tool.templateId);
  // An own entry only: a tool named `constructor` must not read the prototype.
  const fromTemplate =
    template !== undefined && Object.hasOwn(template.toolDescriptions, tool.name)
      ? template.toolDescriptions[tool.name]
      : undefined;
  if (fromTemplate !== undefined) {
    return { description: { en: fromTemplate.en, de: fromTemplate.de }, descriptionSource: "template" };
  }
  const own = textOf(tool.definition, "description");
  if (own !== undefined) return { description: { en: own, de: own }, descriptionSource: "server" };
  if (template !== undefined) {
    return {
      description: { en: template.description.en, de: template.description.de },
      descriptionSource: "template",
    };
  }
  return {
    description: { en: tool.serverDescription, de: tool.serverDescription },
    descriptionSource: "server",
  };
}
