import { readFileSync } from "node:fs";
import { shippedTemplates } from "../data/shippedTemplates.ts";
import type { Template } from "../interfaces/Template.ts";
import type { TemplateCatalog } from "../interfaces/TemplateCatalog.ts";
import { templateSchema } from "../schemas/templateSchema.ts";

/** Validates one template; the error names where it came from and each problem's path, never a value. */
function templateOf(input: unknown, origin: string): Template {
  const result = templateSchema.safeParse(input);
  if (result.success) return result.data;
  const problems = result.error.issues.map(
    (issue) => `${issue.path.join(".") || "(template)"}: ${issue.message}`,
  );
  throw new Error(`The template ${origin} is invalid: ${problems.join("; ")}`);
}

/**
 * Loads the catalog once at start (ADR 0010 §1, §3): the templates that
 * ship with the product and those of the files in `templates.files`, one
 * JSON template per file, each validated by `templateSchema`. An invalid
 * template, an unreadable file or an id used twice stops the start.
 */
export function loadTemplateCatalog(files: readonly string[]): TemplateCatalog {
  const catalog = new Map<string, Template>();
  const add = (template: Template, origin: string): void => {
    if (catalog.has(template.id)) throw new Error(`The template ${origin} repeats the id ${template.id}.`);
    catalog.set(template.id, template);
  };
  for (const [index, input] of shippedTemplates.entries()) {
    add(templateOf(input, `shipped as number ${index + 1}`), `shipped as number ${index + 1}`);
  }
  for (const file of files) {
    let input: unknown;
    try {
      input = JSON.parse(readFileSync(file, "utf8"));
    } catch (error) {
      throw new Error(`The template file ${file} cannot be read as JSON.`, { cause: error });
    }
    add(templateOf(input, `of ${file}`), `of ${file}`);
  }
  return catalog;
}
