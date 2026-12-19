import { SLUG } from "@fundusstack/mcp-gateway-contracts";
import { defineModuleConfig } from "@fundusstack/module-sdk/build";

/**
 * The module `fundus_mcp_gateway`: the preset of the module SDK exposes only
 * `./module` (`src/module.ts`), shares the singletons of the host, writes
 * `mf-manifest.json` with addresses relative to it and a content hash in
 * every other file name, and fails the build when any of that changed. The
 * image module-mcp-gateway serves `dist/`, which the platform's module proxy
 * passes on at `/_modules/mcp-gateway/`. `pnpm dev` serves the module on
 * port 3001 and the development host of the SDK on port 3000.
 */
export default defineModuleConfig({ slug: SLUG, module: "./src/module.ts" }, { root: import.meta.dirname });
