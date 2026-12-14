/**
 * @file Checks the shape of every operation of the snapshot
 * `openapi/v1.json` against § 8.3 and § 8.5 of the HTTP API policy: the
 * `operationId` (unique, camelCase, its verb fixed by the method), at least
 * one tag, exactly one valid `x-fundus-permission`, `x-fundus-events` on
 * every `POST`, `PATCH` and `DELETE`, and an `x-fundus-protocol` only with a
 * value of the protocol table. An operation that implements a protocol may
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
}

/** The part of the snapshot this check reads. */
interface OpenApiDocument {
  /** Operations by path and method. */
  readonly paths: Record<string, Record<string, Operation | undefined>>;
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
