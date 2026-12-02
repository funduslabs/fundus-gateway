import { Ajv2020, type ErrorObject, type ValidateFunction } from "ajv/dist/2020.js";
import { RE2 } from "re2-wasm";

/** Compiled input schemas kept, by pinned hash; the least recently used is dropped beyond this. */
const MAX_COMPILED = 1000;

/** Most failing paths named in one refusal. */
const MAX_PATHS = 20;

const compiled = new Map<string, ValidateFunction | Error>();

/**
 * Validates a tool call's arguments against the pinned input schema
 * (ADR 0002 §7.4) and returns the failing argument paths as JSON pointers
 * (`""` for the arguments as a whole), at most 20; none when they are
 * valid. A schema is compiled once per pinned hash. A pinned schema that
 * cannot be compiled (a remote `$ref`, an invalid keyword value, a pattern
 * RE2 does not support) admits no call; it fails with that error.
 */
export function argumentErrorsOf(
  pin: { readonly hash: string; readonly inputSchema: unknown },
  args: Readonly<Record<string, unknown>>,
): string[] {
  let validate = compiled.get(pin.hash);
  if (validate === undefined) {
    try {
      // An instance per schema: none keeps another's `$id`, and a dropped schema leaves nothing behind.
      validate = compilerOf().compile(schemaOf(pin.inputSchema));
    } catch (error) {
      validate = error instanceof Error ? error : new Error(String(error));
    }
    if (compiled.size >= MAX_COMPILED) compiled.delete(compiled.keys().next().value as string);
  } else {
    compiled.delete(pin.hash);
  }
  compiled.set(pin.hash, validate);
  if (validate instanceof Error) throw validate;
  if (validate(args)) return [];
  const paths = [...new Set((validate.errors ?? []).map(pathOf))];
  return paths.slice(0, MAX_PATHS);
}

/**
 * `pattern` and `patternProperties` run on RE2, whose time is linear in the
 * input, so no pinned pattern can hold the event loop (ReDoS); a pattern
 * RE2 does not support (lookaround, backreferences) fails to compile.
 */
const regExp = Object.assign((pattern: string, flags: string) => new RE2(pattern, flags), {
  code: 'new (require("re2-wasm").RE2)',
});

/**
 * A JSON Schema compiler for pinned schemas, which are untrusted (ADR 0002
 * §7.4): no `$ref` is ever loaded, so a reference outside the schema fails
 * to compile; patterns run on RE2; unknown keywords and formats are
 * annotations; no console output.
 */
function compilerOf(): Ajv2020 {
  return new Ajv2020({
    strict: false,
    allErrors: true,
    validateSchema: false,
    logger: false,
    code: { regExp },
  });
}

/** The argument an error is about: a missing or unexpected member is named itself, not its object. */
function pathOf(error: ErrorObject): string {
  const member =
    error.keyword === "required"
      ? (error.params as { readonly missingProperty?: string }).missingProperty
      : error.keyword === "additionalProperties"
        ? (error.params as { readonly additionalProperty?: string }).additionalProperty
        : undefined;
  return member === undefined
    ? error.instancePath
    : `${error.instancePath}/${member.replaceAll("~", "~0").replaceAll("/", "~1")}`;
}

/** The input schema as a schema object; a tool without one takes any object (MCP requires `type: object`). */
function schemaOf(inputSchema: unknown): object | boolean {
  if (typeof inputSchema === "boolean") return inputSchema;
  if (typeof inputSchema === "object" && inputSchema !== null && !Array.isArray(inputSchema))
    return inputSchema;
  return { type: "object" };
}
