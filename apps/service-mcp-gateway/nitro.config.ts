import { copyFileSync, existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { manifest } from "@funduslabs/mcp-gateway-contracts";
import { defineConfig } from "nitro";

/**
 * The console module's build (`module-mcp-gateway`, a dev dependency, so
 * Turborepo builds it first). The image serves it below
 * `/module/<version>/`, `<version>` being the manifest's; the platform
 * fetches it there and serves it to browsers below
 * `/_modules/mcp-gateway/<version>/` (ADR G-0011 §2.1, G-0016 §3.2).
 */
const moduleDist = join(import.meta.dirname, "node_modules/@funduslabs/module-mcp-gateway/dist");

/** The WebAssembly of `re2-wasm` (the RE2 engine of argument validation, ADR 0017 §3.2). */
const re2Wasm = join(dirname(createRequire(import.meta.url).resolve("re2-wasm")), "../wasm/re2.wasm");

/** Fails the build without the module, or with one built for another version. */
function checkedModuleDist(): string {
  const remoteManifest = join(moduleDist, "mf-manifest.json");
  if (!existsSync(remoteManifest)) {
    throw new Error(`${remoteManifest} is missing: build @funduslabs/module-mcp-gateway first.`);
  }
  const { metaData } = JSON.parse(readFileSync(remoteManifest, "utf8")) as {
    metaData: { publicPath: string };
  };
  const publicPath = `/_modules/${manifest.id}/${manifest.version}/`;
  if (metaData.publicPath !== publicPath) {
    throw new Error(`The module was built for ${metaData.publicPath}, not ${publicPath}: build it again.`);
  }
  return moduleDist;
}

export default defineConfig({
  // File routing: `src/routes/` (one file per operation) and `src/middleware/`
  // (request id, access log, error hand-over).
  serverDir: "./src",
  // `serverDir` makes Nitro scan more than routes: `src/modules/*/index.ts`
  // would load as Nitro build modules, `src/plugins/` as plugins and
  // `src/tasks/` as tasks. Only `routes/` and `middleware/` are Nitro's here.
  ignore: ["modules/**", "plugins/**", "tasks/**", "api/**"],
  // No custom server entry: Nitro's own serves the routes.
  serverEntry: false,
  // The only public assets: the module's files, unchanged for a version;
  // ETag and Last-Modified let the platform revalidate them.
  publicAssets: [{ baseURL: `/module/${manifest.version}`, dir: checkedModuleDist() }],
  sourcemap: true,
  // Loads its `re2.wasm` next to its own file at run time, so it stays a traced package
  // in `.output/server/node_modules`, not bundled; the trace copies only JavaScript.
  traceDeps: ["re2-wasm"],
  hooks: {
    compiled(nitro) {
      copyFileSync(
        re2Wasm,
        join(nitro.options.output.serverDir, "node_modules/re2-wasm/build/wasm/re2.wasm"),
      );
    },
  },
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
        "The API of the Fundus MCP Gateway: servers, their tools and prompts, virtual servers, approvals, permissions, kill switches, connections and the audit log. JSON:API 1.1 (ADR G-0012) except the MCP endpoint `/mcp/{virtualServer}`, which speaks MCP 2026-07-28 over Streamable HTTP; its errors after the request reached the gateway are JSON-RPC errors. Every request reaches the gateway through the platform proxy, which authenticates the caller's platform credential, may answer `401`, `403`, `404` and `429` itself, and forwards a product JWT; the tenant is the one in that token. SpiceDB decides access through the platform's authorisation API, and a missing or denied resource is a `404`. A `400` `invalid_request` lists one error object per problem, with `source.parameter`, `source.header` or `source.pointer`. Statuses every operation can answer are not repeated per operation: `405` for another method of a known path, `406` when `Accept` rules out the response media type, `415` for a request body of another media type, `503` `platform_unavailable` for an operation that needs a product JWT while the platform's signing keys cannot be read, `503` `database_unavailable` for an operation that reads or writes data before the gateway has migrated its database, `503` `upstream_guard_unavailable` for an operation that calls an upstream MCP server before the gateway has resolved the addresses of its own infrastructure, and, for requests with `Idempotency-Key`, `409` `idempotency_key_in_use` while the first request runs and `422` `idempotency_key_reused` for a key used with another request.",
    },
    ui: { scalar: false, swagger: false },
  },
});
