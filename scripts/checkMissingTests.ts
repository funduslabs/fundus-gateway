// Fails when a scenario that 06 Testing § 6.3 (5) requires is missing (04 Continuous integration § 4.2 (2)).
// Each scenario in features/ of a service names what it covers by a tag:
// - `@operation:<operationId>:<status>` for every operation and response status in its openapi/ documents;
// - `@event:<type>` for every event it publishes (the `eventTypes` of
//   packages/mcp-gateway-contracts) and every platform event it consumes (each type its src/ compares
//   with `event.type === "<type>"`, and at least one type of each prefix it accepts with
//   `event.type.startsWith("<prefix>")`);
// - `@webhook:<name>` for every webhook of a third party it receives, and `@mcp:<tool>` for every MCP
//   tool it exposes: the gateway has neither, as it forwards the tools of the servers it governs.
// The events of `later` are declared for features the gateway does not have yet, so no scenario can
// see them published; the check fails once one of them has a scenario or is no longer declared.
// Every route of the console (`src/routes/<name>Route.tsx`) needs its stories in `<name>Route.stories.tsx`
// next to it (§ 6.4 (1)), and a module test in its `test/` that opens one of them by its id
// (`routes-<title>--<story>`, § 6.4 (3)); `test/stories.spec.ts`, which opens every story, does not count.
// The console has no plugin that renders a component: its plugins are the routes and navigation items.
// The routes of `pendingRoutes` have no module test yet (FUN-258); the check fails once one has.
// System E2E tests (§ 6.5 (4)) are not checked here yet.
import { eventTypes } from "@fundusstack/mcp-gateway-contracts";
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

/** Events the contracts declare for later features (prompts, retention of audit records; FUN-186). */
const later = [
  "mcp-gateway.prompt.definition_changed",
  "mcp-gateway.prompt.approved",
  "mcp-gateway.prompt.rejected",
  "mcp-gateway.audit_records.expired",
];

const declared: readonly string[] = eventTypes;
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

/** The routes whose flows are still tested in jsdom, until their module tests replace them (FUN-258). */
const pendingRoutes = [
  "accessRoute",
  "approvalRoute",
  "approvalsRoute",
  "auditRoute",
  "catalogRoute",
  "catalogVirtualServerRoute",
  "consoleRoute",
  "editVirtualServerRoute",
  "killSwitchesRoute",
  "newVirtualServerRoute",
  "overviewRoute",
  "registerServerRoute",
  "reidentificationRoute",
  "reidentificationsRoute",
  "serverAccessRoute",
  "serverRoute",
  "serversRoute",
  "subjectAccessRoute",
  "virtualServerRoute",
  "virtualServersRoute",
];

/** Storybook's id of a story title: `Routes/Kill switches` is `routes-kill-switches`. */
function storyIdOf(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const frontend = "apps/module-mcp-gateway";
const moduleTests = files
  .filter((path) => path.startsWith(`${frontend}/test/`) && path.endsWith(".spec.ts"))
  .filter((path) => path !== `${frontend}/test/stories.spec.ts`)
  .map((path) => readFileSync(path, "utf8"));
for (const path of files) {
  const route = new RegExp(`^${frontend}/src/routes/(\\w+Route)\\.tsx$`).exec(path)?.[1];
  if (route === undefined) continue;
  const stories = path.replace(/\.tsx$/, ".stories.tsx");
  if (!files.includes(stories)) {
    missing.push(`${frontend}: no stories ${stories}`);
    continue;
  }
  const title = /\btitle:\s*"([^"]+)"/.exec(readFileSync(stories, "utf8"))?.[1];
  const id = title === undefined ? undefined : `"${storyIdOf(title)}--`;
  const tested = id !== undefined && moduleTests.some((source) => source.includes(id));
  if (pendingRoutes.includes(route)) {
    if (tested)
      missing.push(
        `scripts/checkMissingTests.ts: ${route} has a module test now, remove it from pendingRoutes`,
      );
  } else if (!tested) missing.push(`${frontend}: no module test opens a story of ${stories}`);
}
for (const route of pendingRoutes) {
  if (!files.includes(`${frontend}/src/routes/${route}.tsx`))
    missing.push(`scripts/checkMissingTests.ts: ${route} is no longer a route, remove it from pendingRoutes`);
}

if (missing.length > 0) {
  console.error(missing.join("\n"));
  process.exit(1);
}
