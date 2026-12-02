import { defineRemoteConfig } from "@funduslabs/build";
import { manifest } from "@funduslabs/mcp-gateway-contracts";
import { defineConfig } from "@rsbuild/core";

/**
 * The remote `fundus_mcp_gateway` (ADR G-0016 §3, §5): the preset fixes the
 * name, the shared singletons, the public path
 * `/_modules/mcp-gateway/<version>/` and the entry `mf-manifest.json`, and
 * exposes `./routes` (`src/routes.tsx`). The version is the manifest's, so
 * the service serves this build below `/module/<version>/` and the platform
 * loads it for exactly that manifest. `pnpm dev` serves it on port 3001 for
 * the host's `FUNDUS_DEV_REMOTES=mcp-gateway=http://localhost:3001`.
 */
export default defineConfig(
  defineRemoteConfig(
    { slug: manifest.id, version: manifest.version, routes: "./src/routes.tsx" },
    {
      root: import.meta.dirname,
      output: { distPath: { root: "dist" }, cleanDistPath: true },
    },
  ),
);
