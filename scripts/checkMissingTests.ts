// Fails when a scenario that 06 Testing § 6.3 (5) requires is missing (04 Continuous integration § 4.2 (2)).
// Each scenario in features/ of a service names what it covers by a tag:
// - `@operation:<operationId>:<status>` for every operation and response status in its openapi/ documents;
// - `@event:<type>` for every event it publishes (the `events` of the manifest of
//   packages/mcp-gateway-contracts) and every platform event it consumes (each type its src/ compares
//   with `event.type === "<type>"`, and at least one type of each prefix it accepts with
//   `event.type.startsWith("<prefix>")`);
// - `@webhook:<name>` for every webhook of a third party it receives, and `@mcp:<tool>` for every MCP
//   tool it exposes: the gateway has neither, as it forwards the tools of the servers it governs.
// The events of `later` are declared for features the gateway does not have yet, so no scenario can
// see them published; the check fails once one of them has a scenario or is no longer declared.
// Module tests (§ 6.4 (3)) and system E2E tests (§ 6.5 (4)) are not checked here yet.
import { manifest } from "@fundusstack/mcp-gateway-contracts";
import { readFileSync, statSync } from "node:fs";
import { git, gitList } from "./git.ts";

process.chdir(git("rev-parse", "--show-toplevel").trim());

const files = gitList("ls-files", "-z", "--cached", "--others", "--exclude-standard").filter(
  (path) => statSync(path, { throwIfNoEntry: false })?.isFile() ?? false,
);

/** Every tag in the feature files below a folder. */
function tagsIn(folder: string): Set<string> {
  const tags = new Set<string>();
  for (const path of files) {
    if (!path.startsWith(`${folder}/`) || !path.endsWith(".feature")) continue;
    for (const line of readFileSync(path, "utf8").split("\n")) {
      if (!line.trimStart().startsWith("@")) continue;
      for (const [tag] of line.matchAll(/@[\w:$.*-]+/g)) tags.add(tag);
    }
  }
  return tags;
}

const methods = ["get", "put", "post", "patch", "delete", "head", "options", "trace"];
type Operation = { operationId?: string; responses?: Record<string, unknown> };

/** The tag of every operation and status in the OpenAPI documents of a service. */
function operationTags(service: string): string[] {
  const documents = files.filter((path) => new RegExp(`^${service}/openapi/v\\d+\\.json$`).test(path));
  return documents.flatMap((path) => {
    const { paths = {} } = JSON.parse(readFileSync(path, "utf8")) as {
      paths?: Record<string, Record<string, Operation>>;
    };
    return Object.values(paths).flatMap((item) =>
      methods.flatMap((method) => {
        const operation = item[method];
        if (operation?.operationId === undefined) return [];
        return Object.keys(operation.responses ?? {})
          .filter((status) => status !== "default")
          .map((status) => `@operation:${operation.operationId}:${status}`);
      }),
    );
  });
}

/** The types and the type prefixes of the platform events the source of a service acts on. */
function consumedEvents(service: string): { types: string[]; prefixes: string[] } {
  const types = new Set<string>();
  const prefixes = new Set<string>();
  for (const path of files) {
    if (!path.startsWith(`${service}/src/`) || !path.endsWith(".ts")) continue;
    const source = readFileSync(path, "utf8");
    for (const [, type] of source.matchAll(/\bevent\.type\s*===\s*"([^"]+)"/g)) types.add(type!);
    for (const [, prefix] of source.matchAll(/\bevent\.type\.startsWith\(\s*"([^"]+)"\s*\)/g))
      prefixes.add(prefix!);
  }
  return { types: [...types], prefixes: [...prefixes] };
}

/** Events the manifest declares for later features (prompts, retention of audit records; FUN-186). */
const later = [
  "mcp_gateway.prompt_definition_changed",
  "mcp_gateway.prompt_approved",
  "mcp_gateway.prompt_rejected",
  "mcp_gateway.audit_records_expired",
];

const declared: readonly string[] = manifest.events;
const missing: string[] = [];
const service = "apps/service-mcp-gateway";
const tags = tagsIn(`${service}/features`);
const consumed = consumedEvents(service);
const required = [
  ...operationTags(service),
  ...declared.filter((type) => !later.includes(type)).map((type) => `@event:${type}`),
  ...consumed.types.map((type) => `@event:${type}`),
];
for (const tag of required) if (!tags.has(tag)) missing.push(`${service}: no scenario ${tag}`);
for (const type of later) {
  if (!declared.includes(type)) missing.push(`scripts/checkMissingTests.ts: ${type} is no longer declared`);
  if (tags.has(`@event:${type}`))
    missing.push(`scripts/checkMissingTests.ts: ${type} has a scenario now, remove it from later`);
}
for (const prefix of consumed.prefixes) {
  if (![...tags].some((tag) => tag.startsWith(`@event:${prefix}`)))
    missing.push(`${service}: no scenario @event:${prefix}<type>`);
}

if (missing.length > 0) {
  console.error(missing.join("\n"));
  process.exit(1);
}
