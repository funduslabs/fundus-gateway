import type { IDefinitionText } from "../interfaces/IDefinitionText.ts";

/** A member name as a token of a JSON Pointer. */
function pointerTokenOf(name: string): string {
  return name.replaceAll("~", "~0").replaceAll("/", "~1");
}

/**
 * Every text of a tool definition that a model may read: every string value, at any depth, such as the descriptions
 * of the tool and its arguments, and the name of every member, since a schema's property names are free text too.
 *
 * @param definition - The definition as the server listed it.
 * @param pointer - The JSON Pointer of `definition`, empty for the whole definition.
 * @returns The texts, in the order of the definition.
 */
export function definitionTextsOf(definition: unknown, pointer = ""): IDefinitionText[] {
  if (typeof definition === "string") return [{ pointer, text: definition }];
  if (typeof definition !== "object" || definition === null) return [];
  const isList = Array.isArray(definition);
  return Object.entries(definition).flatMap(([name, value]) => {
    const member = `${pointer}/${pointerTokenOf(name)}`;
    const texts = definitionTextsOf(value, member);
    return isList ? texts : [{ pointer: member, text: name }, ...texts];
  });
}
