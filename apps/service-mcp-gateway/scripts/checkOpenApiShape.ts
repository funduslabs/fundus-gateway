/**
 * @file Checks the shape of every operation of the snapshot
 * `openapi/v1.json` against § 8.3 and § 8.5 of the HTTP API policy: the
 * path (below `/api/mcp-gateway/v1/` or `/.well-known/`, § 8.2), the names
 * of its path parameters (§ 8.6 (4)), the
 * `operationId` (unique, camelCase, its verb fixed by the method), at least
 * one tag, exactly one valid `x-fundus-permission`, `x-fundus-events` on
 * every `POST`, `PATCH` and `DELETE`, and an `x-fundus-protocol` only with a
 * value of the protocol table; and the rules of § 8.9 and § 8.10 that a
 * document shows: `fields[<type>]` on every JSON:API `GET` for the type it
 * returns, cursor pagination on every list, `If-Match` on every `PATCH` and
 * `DELETE`, and `Idempotency-Key` on every creating `POST`. An operation that implements a protocol may
 * name its verb after the protocol, since the protocol, not a resource,
 * defines what it does. Run by `pnpm openapi:check` after the export, so
 * `pnpm check:push` fails on the first operation out of shape.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** The snapshot this script reads. */
const snapshotFile = join(dirname(fileURLToPath(import.meta.url)), "..", "openapi", "v1.json");

/** The slug of the service, the `<slug>` of a tenant-wide permission. */
const SLUG = "mcp-gateway";

/** The prefix of every operation path but those of `/.well-known/` (§ 8.2 (1)). */
const API_PREFIX = `/api/${SLUG}/v1/`;

/** A path parameter: `{id}` for the addressed resource, `{<type>Id}` for a parent (§ 8.6 (4)). */
const PATH_PARAMETER = /^(?:id|[a-z][A-Za-z0-9]*Id)$/;

/** HTTP methods of an OpenAPI path item. */
const METHODS = ["get", "put", "post", "delete", "options", "head", "patch", "trace"];

/** The values of `x-fundus-protocol` the protocol table of § 8.3 (2) allows. */
const PROTOCOLS = new Set([
  "https://openid.net/specs/openid-connect-discovery-1_0.html",
  "https://www.rfc-editor.org/rfc/rfc8414",
  "https://www.rfc-editor.org/rfc/rfc9728",
  "https://datatracker.ietf.org/doc/draft-ietf-oauth-v2-1/",
  "https://www.rfc-editor.org/rfc/rfc7591",
  "https://www.rfc-editor.org/rfc/rfc7009",
  "https://www.rfc-editor.org/rfc/rfc7517",
  "https://openid.net/specs/openid-connect-core-1_0.html",
  "https://html.spec.whatwg.org/multipage/server-sent-events.html",
  "https://www.rfc-editor.org/rfc/rfc7644",
  "https://modelcontextprotocol.io/specification",
  "https://www.standardwebhooks.com/",
  "fundus-manifest",
  "fundus-openapi",
  "https://github.com/ndjson/ndjson-spec",
]);

/** A permission name: snake_case. */
const NAME = "[a-z][a-z0-9_]*";

/** The values of `x-fundus-permission` (§ 8.5 (3)). */
const PERMISSION = new RegExp(
  `^(public|self|operator|${SLUG.replaceAll("-", "\\-")}\\.${NAME}|${NAME}(/${NAME})?#${NAME})$`,
);

/** An `operationId` in camelCase, `<verb><Resource>`. */
const OPERATION_ID = /^[a-z]+(?:[A-Z][a-z0-9]*)+$/;

/** The part of an operation this check reads. */
interface Operation {
  /** The operation's id. */
  readonly operationId?: string;
  /** The operation's tags. */
  readonly tags?: readonly string[];
  /** Who may call the operation (§ 8.5 (3)). */
  readonly "x-fundus-permission"?: unknown;
  /** The events the operation publishes (§ 8.5 (4)). */
  readonly "x-fundus-events"?: unknown;
  /** The protocol the operation implements (§ 8.3 (3)). */
  readonly "x-fundus-protocol"?: unknown;
  /** The parameters, inline (`name`) or as a reference to a component. */
  readonly parameters?: readonly { readonly name?: string; readonly $ref?: string }[];
  /** The responses by status. */
  readonly responses?: Record<string, { readonly content?: Record<string, { readonly schema?: Schema }> }>;
}

/** The part of a JSON schema this check follows to the `type` of a resource. */
interface Schema {
  /** A reference to a component schema. */
  readonly $ref?: string;
  /** The members of an object. */
  readonly properties?: Record<
    string,
    Schema & { readonly const?: string; readonly enum?: readonly string[] }
  >;
  /** The items of an array. */
  readonly items?: Schema;
}

/** The part of the snapshot this check reads. */
interface OpenApiDocument {
  /** Operations by path and method. */
  readonly paths: Record<string, Record<string, Operation | undefined>>;
  /** The component schemas and parameters. */
  readonly components: {
    readonly schemas: Record<string, Schema>;
    readonly parameters: Record<string, { readonly name: string }>;
  };
}

/** The component a `$ref` names, or the schema itself. */
function resolved(schema: Schema | undefined, document: OpenApiDocument): Schema | undefined {
  return schema?.$ref === undefined
    ? schema
    : document.components.schemas[schema.$ref.split("/").at(-1) ?? ""];
}

/** The resource `type`s of the `data` of a JSON:API document schema. */
function resourceTypesOf(schema: Schema | undefined, document: OpenApiDocument): string[] {
  const data = resolved(resolved(schema, document)?.properties?.["data"], document);
  const resource = resolved(data?.items ?? data, document);
  const type = resource?.properties?.["type"];
  if (type?.const !== undefined) return [type.const];
  return [...(type?.enum ?? [])];
}

/** The names of an operation's parameters, those of referenced components included. */
function parameterNamesOf(operation: Operation, document: OpenApiDocument): string[] {
  return (operation.parameters ?? []).map(
    (parameter) =>
      parameter.name ?? document.components.parameters[parameter.$ref?.split("/").at(-1) ?? ""]?.name ?? "",
  );
}

/**
 * Health and version: the stack's shared operations, answered by
 * `handleLiveness`, `handleReadiness` and `handleVersion` of
 * `@fundusstack/server-sdk/http` in one fixed shape for probes, without sparse
 * fieldsets, as every service of the stack serves them.
 */
const SHARED_SYSTEM_OPERATIONS = new Set(["getLiveness", "getReadiness", "getVersion"]);

/** The problems of an operation with the rules of § 8.9 and § 8.10 that its document shows. */
function readWriteProblemsOf(
  method: string,
  path: string,
  operation: Operation,
  document: OpenApiDocument,
): string[] {
  const name = `${method.toUpperCase()} ${path}`;
  const names = parameterNamesOf(operation, document);
  const problems: string[] = [];
  const operationId = operation.operationId ?? "";
  if (method === "get" && !SHARED_SYSTEM_OPERATIONS.has(operationId)) {
    const schema = operation.responses?.["200"]?.content?.["application/vnd.api+json"]?.schema;
    for (const type of schema === undefined ? [] : resourceTypesOf(schema, document)) {
      if (!names.includes(`fields[${type}]`)) problems.push(`${name} does not accept fields[${type}].`);
    }
    if (
      operationId.startsWith("list") &&
      !["page[size]", "page[after]", "page[before]"].every((page) => names.includes(page))
    ) {
      problems.push(`${name} is a list without page[size], page[after] and page[before].`);
    }
  }
  if ((method === "patch" || method === "delete") && !names.includes("If-Match")) {
    problems.push(`${name} does not require If-Match.`);
  }
  if (method === "post" && operationId.startsWith("create") && !names.includes("Idempotency-Key")) {
    problems.push(`${name} does not accept Idempotency-Key.`);
  }
  return problems;
}

/** The camelCase form of a kebab-case path segment (`apply-recommended-permissions` → `applyRecommendedPermissions`). */
function camelCaseOf(segment: string): string {
  return segment.replaceAll(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
}

/** The verbs an operation of a resource may start its `operationId` with (§ 8.5 (1), § 8.10 (2)). */
function verbsOf(method: string, path: string): readonly string[] {
  if (method === "get") return ["list", "get"];
  if (method === "patch") return ["update"];
  if (method === "delete") return ["delete"];
  // A command is `POST /<type>/{id}/<verb>`; every other `POST` creates a resource.
  const command = /\/\{[A-Za-z]+\}\/([a-z][a-z-]*)$/.exec(path);
  return command?.[1] === undefined ? ["create"] : [camelCaseOf(command[1])];
}

/** The problems of one operation. */
function problemsOf(method: string, path: string, operation: Operation): string[] {
  const name = `${method.toUpperCase()} ${path}`;
  const problems: string[] = [];
  const { operationId, tags } = operation;
  const protocol = operation["x-fundus-protocol"];
  const permission = operation["x-fundus-permission"];
  if (protocol !== undefined && (typeof protocol !== "string" || !PROTOCOLS.has(protocol))) {
    problems.push(`${name}: x-fundus-protocol ${JSON.stringify(protocol)} is not a protocol of § 8.3 (2).`);
  }
  if (operationId === undefined || !OPERATION_ID.test(operationId)) {
    problems.push(`${name}: operationId ${JSON.stringify(operationId)} is not camelCase <verb><Resource>.`);
  } else if (protocol === undefined && !verbsOf(method, path).some((verb) => operationId.startsWith(verb))) {
    problems.push(
      `${name}: operationId ${operationId} must start with ${verbsOf(method, path).join(" or ")}.`,
    );
  }
  if (!path.startsWith(API_PREFIX) && !path.startsWith("/.well-known/")) {
    problems.push(`${name}: the path must start with ${API_PREFIX} or /.well-known/.`);
  }
  if (path.startsWith("/.well-known/") && protocol === undefined) {
    problems.push(`${name}: a path below /.well-known/ must be a protocol of § 8.3 (2).`);
  }
  for (const [, parameter] of path.matchAll(/\{([^}]*)\}/g)) {
    if (!PATH_PARAMETER.test(parameter ?? "")) {
      problems.push(`${name}: the path parameter {${parameter}} must be {id} or {<type>Id}.`);
    }
  }
  if (tags === undefined || tags.length === 0) problems.push(`${name} has no tag.`);
  if (typeof permission !== "string" || !PERMISSION.test(permission)) {
    problems.push(`${name}: x-fundus-permission ${JSON.stringify(permission)} is not one valid permission.`);
  } else if (permission.includes("#") && !path.includes("{")) {
    problems.push(`${name}: x-fundus-permission ${permission} needs a path parameter that names its object.`);
  }
  if (["post", "patch", "delete"].includes(method) && !Array.isArray(operation["x-fundus-events"])) {
    problems.push(`${name} has no x-fundus-events.`);
  }
  return problems;
}

const document = JSON.parse(readFileSync(snapshotFile, "utf8")) as OpenApiDocument;
const seen = new Set<string>();
const problems: string[] = [];
for (const [path, item] of Object.entries(document.paths)) {
  for (const method of METHODS) {
    const operation = item[method];
    if (operation === undefined) continue;
    problems.push(...problemsOf(method, path, operation));
    if (operation["x-fundus-protocol"] === undefined) {
      problems.push(...readWriteProblemsOf(method, path, operation, document));
    }
    if (operation.operationId !== undefined && seen.has(operation.operationId)) {
      problems.push(`${method.toUpperCase()} ${path}: operationId ${operation.operationId} is used twice.`);
    }
    if (operation.operationId !== undefined) seen.add(operation.operationId);
  }
}
if (problems.length > 0) {
  console.error(["checkOpenApiShape: operations out of shape:", ...problems].join("\n  "));
  process.exit(1);
}
console.log("checkOpenApiShape: every operation of openapi/v1.json is in shape");
