import { SLUG } from "@fundusstack/mcp-gateway-contracts";
import { defineModuleConfig } from "@fundusstack/module-sdk/build";
import { defineConfig } from "@rsbuild/core";

/**
 * The module `fundus_mcp_gateway`: the preset of the module SDK exposes only
 * `./module` (`src/module.ts`), shares the singletons of the host, writes
 * `mf-manifest.json` with addresses relative to it and a content hash in
 * every other file name, and fails the build when any of that changed. The
 * image module-mcp-gateway serves the build, which the platform's module proxy
 * passes on at `/_modules/mcp-gateway/`. `pnpm dev` serves the module on
 * port 3001 and the development host of the SDK on port 3000.
 *
 * There are two builds: `dist/`, and with `--env-mode tour` `dist-tour/`, which
 * also has the guided tour. The image holds both, and its configuration says
 * which one it serves (README: Guided tour). `pnpm dev` has the tour.
 */
export default defineConfig(({ command, envMode }) => {
  const hasTour = envMode === "tour";
  return defineModuleConfig(
    { slug: SLUG, module: "./src/module.ts" },
    {
      root: import.meta.dirname,
      source: { define: { "globalThis.isTourOffered": hasTour || command === "dev" } },
      output: { distPath: { root: hasTour ? "dist-tour" : "dist" } },
    },
  );
});
