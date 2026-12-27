import type { ITemplateCatalog } from "../../../interfaces/ITemplateCatalog.ts";

/**
 * The tools whose catalog description in a template contains `text` in
 * English or German, ignoring case, as `<templateId>\n<upstream name>`.
 *
 * @param templates - The catalog templates to search.
 * @param text - The search text.
 * @returns The matching tools of every template; empty if none matches.
 */
export function templateToolsMatching(templates: ITemplateCatalog, text: string): string[] {
  const wanted = text.toLocaleLowerCase();
  return [...templates.values()].flatMap((template) =>
    Object.entries(template.toolDescriptions)
      .filter(([, description]) =>
        [description.en, description.de].some((value) => value.toLocaleLowerCase().includes(wanted)),
      )
      .map(([name]) => `${template.id}\n${name}`),
  );
}
