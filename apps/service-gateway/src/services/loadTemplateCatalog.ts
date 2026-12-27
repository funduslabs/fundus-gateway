import { readFileSync } from "node:fs";
import { attemptSync, err, type IError, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { shippedTemplates } from "../constants/shippedTemplates.ts";
import type { ITemplate } from "../interfaces/ITemplate.ts";
import type { ITemplateCatalog } from "../interfaces/ITemplateCatalog.ts";
import { templateSchema } from "../schemas/templateSchema.ts";

/** The `invalid_config` of a template that cannot be loaded. */
function invalidConfig(detail: string, cause?: unknown): IError {
  return { code: "invalid_config", detail, ...(cause === undefined ? {} : { cause }) };
}

/** Validates one template; the error names where it came from and each problem's path, never a value. */
function templateOf(input: unknown, origin: string): IResult<ITemplate, IError> {
  const result = templateSchema.safeParse(input);
  if (result.success) return ok(result.data);
  const problems = result.error.issues.map(
    (issue) => `${issue.path.join(".") || "(template)"}: ${issue.message}`,
  );
  return err(invalidConfig(`The template ${origin} is invalid: ${problems.join("; ")}`));
}

/**
 * Loads the catalog once at start: the templates that
 * ship with the product and those of the files in `templates.files`, one
 * JSON template per file, each validated by `templateSchema`. An invalid
 * template, an unreadable file or an id used twice is `invalid_config`,
 * which stops the start.
 *
 * @param files - The paths of the operator's template files, `templates.files` of the configuration.
 * @returns The templates by id, or `invalid_config` naming the template or file that failed.
 */
export function loadTemplateCatalog(files: readonly string[]): IResult<ITemplateCatalog, IError> {
  const catalog = new Map<string, ITemplate>();
  const add = (input: unknown, origin: string): IResult<void, IError> => {
    const template = templateOf(input, origin);
    if (!template.isOk) return template;
    const { id } = template.value;
    if (catalog.has(id)) return err(invalidConfig(`The template ${origin} repeats the id ${id}.`));
    catalog.set(id, template.value);
    return ok(undefined);
  };
  for (const [index, input] of shippedTemplates.entries()) {
    const added = add(input, `shipped as number ${index + 1}`);
    if (!added.isOk) return added;
  }
  for (const file of files) {
    const input = attemptSync((): unknown => JSON.parse(readFileSync(file, "utf8")));
    if (!input.isOk) {
      return err(invalidConfig(`The template file ${file} cannot be read as JSON.`, input.error));
    }
    const added = add(input.value, `of ${file}`);
    if (!added.isOk) return added;
  }
  return ok(catalog);
}
