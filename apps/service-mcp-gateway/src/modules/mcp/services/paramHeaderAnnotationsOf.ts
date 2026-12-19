import { PARAM_HEADER_TYPES } from "../constants/PARAM_HEADER_TYPES.ts";
import type { IParamHeaderAnnotation } from "../interfaces/IParamHeaderAnnotation.ts";
import { isObjectRecord } from "./isObjectRecord.ts";

/** An HTTP token (RFC 9110 §5.1), the characters a header name may have. */
const TOKEN = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/u;

/** Keywords whose value maps names to subschemas. */
const SCHEMA_MAPS = new Set(["properties", "patternProperties", "$defs", "definitions", "dependentSchemas"]);

/**
 * Keywords whose value is a subschema or a list of them; instance data
 * (`const`, `enum`, `default`, `examples`) is never mistaken for a schema.
 */
const SCHEMA_KEYWORDS = new Set([
  "additionalProperties",
  "items",
  "prefixItems",
  "additionalItems",
  "contains",
  "not",
  "if",
  "then",
  "else",
  "allOf",
  "anyOf",
  "oneOf",
  "propertyNames",
  "unevaluatedItems",
  "unevaluatedProperties",
  "contentSchema",
]);

/**
 * The `x-mcp-header` annotations of an input schema, in the order of the
 * schema: on a property reached from the root through `properties` keys
 * only, with an HTTP token as header name unique in any case, on a string,
 * integer or boolean.
 *
 * @param inputSchema - The pinned input schema of a tool.
 * @returns The annotations; `undefined` when any breaks the rules of MCP 2026-07-28.
 */
export function paramHeaderAnnotationsOf(
  inputSchema: unknown,
): readonly IParamHeaderAnnotation[] | undefined {
  const annotations = visit(inputSchema, []);
  if (annotations === undefined) return undefined;
  const names = new Set(annotations.map((annotation) => annotation.name.toLowerCase()));
  return names.size === annotations.length ? annotations : undefined;
}

/**
 * The annotations of a schema node and its subschemas.
 *
 * @param node - A schema, a list of them, or instance data below a keyword that is not one.
 * @param path - The `properties` chain from the root to the node; undefined once the chain is broken.
 * @returns The annotations; `undefined` when any breaks the rules.
 */
function visit(
  node: unknown,
  path: readonly string[] | undefined,
): readonly IParamHeaderAnnotation[] | undefined {
  if (Array.isArray(node)) return collected(node.map((item) => () => visit(item, undefined)));
  if (!isObjectRecord(node)) return [];
  const own = Object.hasOwn(node, "x-mcp-header") ? annotationOf(node, path) : [];
  if (own === undefined) return undefined;
  return collected([() => own, ...Object.entries(node).map((entry) => () => visitKeyword(entry, path))]);
}

/**
 * The annotations below one keyword of a schema.
 *
 * @param entry - The keyword and its value.
 * @param path - The `properties` chain from the root to the schema; undefined once the chain is broken.
 * @returns The annotations; `undefined` when any breaks the rules.
 */
function visitKeyword(
  [keyword, child]: readonly [string, unknown],
  path: readonly string[] | undefined,
): readonly IParamHeaderAnnotation[] | undefined {
  if (!isObjectRecord(child)) return [];
  if (SCHEMA_MAPS.has(keyword) && !Array.isArray(child)) {
    return collected(
      Object.entries(child).map(
        ([property, subschema]) =>
          () =>
            // Only a chain of `properties` keys keeps an annotation reachable.
            visit(
              subschema,
              keyword === "properties" && path !== undefined ? [...path, property] : undefined,
            ),
      ),
    );
  }
  return SCHEMA_KEYWORDS.has(keyword) ? visit(child, undefined) : [];
}

/**
 * The annotation a schema carries.
 *
 * @param schema - A schema with `x-mcp-header`.
 * @param path - The `properties` chain from the root to the schema; undefined once the chain is broken.
 * @returns The annotation in a list; `undefined` when it breaks the rules.
 */
function annotationOf(
  schema: Readonly<Record<string, unknown>>,
  path: readonly string[] | undefined,
): readonly IParamHeaderAnnotation[] | undefined {
  const name = schema["x-mcp-header"];
  const type = schema["type"];
  if (path === undefined || path.length === 0 || typeof name !== "string" || !TOKEN.test(name))
    return undefined;
  return isParamHeaderType(type) ? [{ name, path, type }] : undefined;
}

/**
 * The annotations of several visits, in order; stops at the first that breaks the rules.
 *
 * @param visits - The visits, run in order.
 * @returns The annotations; `undefined` when any breaks the rules.
 */
function collected(
  visits: readonly (() => readonly IParamHeaderAnnotation[] | undefined)[],
): readonly IParamHeaderAnnotation[] | undefined {
  const annotations: IParamHeaderAnnotation[] = [];
  for (const run of visits) {
    const found = run();
    if (found === undefined) return undefined;
    annotations.push(...found);
  }
  return annotations;
}

/** Whether an annotated argument's declared type is one a header may mirror. */
function isParamHeaderType(type: unknown): type is IParamHeaderAnnotation["type"] {
  return PARAM_HEADER_TYPES.some((headerType) => headerType === type);
}
