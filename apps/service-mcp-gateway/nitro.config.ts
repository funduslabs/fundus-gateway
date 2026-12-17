import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "nitro";

/** The module that makes the options of Nitro's server. */
const serverOptionsModule = fileURLToPath(new URL("./src/config/serverOptionsOf.ts", import.meta.url));

/**
 * The console module's build (`module-mcp-gateway`, a dev dependency, so
 * Turborepo builds it first). The image serves it below `/module/`; the
 * platform's module proxy fetches it there and serves it to browsers below
 * `/_modules/mcp-gateway/`. Its addresses are relative to `mf-manifest.json`
 * and every other file name has a content hash, so no path names a version.
 */
const moduleDist = join(import.meta.dirname, "node_modules/@fundusstack/module-mcp-gateway/dist");

/** Fails the build without the module. */
function checkedModuleDist(): string {
  const remoteManifest = join(moduleDist, "mf-manifest.json");
  if (!existsSync(remoteManifest)) {
    throw new Error(`${remoteManifest} is missing: build @fundusstack/module-mcp-gateway first.`);
  }
  return moduleDist;
}

export default defineConfig({
  // File routing: `src/routes/` (one file per operation) and `src/middleware/`
  // (request fields, error hand-over, client certificates).
  serverDir: "./src",
  // `serverDir` makes Nitro scan more than routes: `src/modules/*/index.ts`
  // would load as Nitro build modules, `src/plugins/` as plugins and
  // `src/tasks/` as tasks. Only `routes/` and `middleware/` are Nitro's here.
  ignore: ["modules/**", "plugins/**", "tasks/**", "api/**"],
  // No custom server entry: Nitro's own serves the routes. A server entry
  // would also be a catch-all route, which turns every 405 into a 404.
  serverEntry: false,
  // Only the options of Nitro's server, which it reads from the module of
  // its server entry: HTTPS with a client certificate of the internal
  // authority with `http.tls` (`src/config/serverOptionsOf.ts`).
  virtual: {
    "#nitro/virtual/server-entry": `import { serverOptionsOf } from ${JSON.stringify(serverOptionsModule)};
const options = serverOptionsOf();
if (!options.isOk) throw new Error(options.error.detail, { cause: options.error.cause });
export const serverEntryOptions = options.value;
export const serverEntryExports = {};
export const builtinWorkerExports = {};`,
  },
  // The only public assets: the module's files; ETag and Last-Modified let
  // the platform revalidate the entry, the only file without a content hash.
  publicAssets: [{ baseURL: "/module", dir: checkedModuleDist() }],
  sourcemap: true,
  // Loaded by the argument validator's worker threads at run time, not imported, so
  // it is traced into `.output/server/node_modules` instead of bundled.
  traceDeps: ["ajv"],
  plugins: ["./src/plugin.ts"],
  // Errors of file routes and middleware as JSON:API error documents.
  errorHandler: "./src/errorHandler.ts",
  experimental: { openAPI: true },
  openAPI: {
    production: "runtime",
    meta: {
      title: "Fundus MCP Gateway API",
      version: "1.0.0",
      description:
        "The API of the Fundus MCP Gateway: servers, their tools and prompts, virtual servers, approvals, permissions, kill switches, connections and the audit log. JSON:API 1.1 except the MCP endpoint `/api/mcp-gateway/v1/mcp/{id}`, which speaks MCP 2026-07-28 over Streamable HTTP; its errors after the request reached the gateway are JSON-RPC errors. Every request reaches the gateway through the platform proxy, which authenticates the caller's platform credential, may answer `401`, `403`, `404` and `429` itself, and forwards a product JWT; the tenant is the one in that token. SpiceDB decides access through the platform's authorisation API, and a missing or denied resource is a `404`. A `400` `invalid_request` lists one error object per problem, with `source.parameter`, `source.header` or `source.pointer`. Statuses every operation can answer are not repeated per operation: `403` `forbidden` when the gateway serves mutual TLS (`http.tls`) and the connection presented no client certificate of the installation's internal authority (except the health checks and the platform's deliveries), `405` for another method of a known path, `406` when `Accept` rules out the response media type, `415` for a request body of another media type, `503` `platform_unavailable` for an operation that needs a product JWT while the platform's signing keys cannot be read, `503` `database_unavailable` for an operation that reads or writes data before the gateway has migrated its database, `503` `upstream_guard_unavailable` for an operation that calls an upstream MCP server before the gateway has resolved the addresses of its own infrastructure, and, for requests with `Idempotency-Key`, `409` `idempotency_key_in_use` while the first request runs and `422` `idempotency_key_reused` for a key used with another request.",
    },
    ui: { scalar: false, swagger: false },
  },
});
