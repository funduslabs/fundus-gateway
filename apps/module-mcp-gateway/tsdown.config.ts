import { defineConfig } from "tsdown";

/**
 * The server of the module's image (Dockerfile): `server/serve.ts` with
 * every dependency in one file, `bundle/serve.js`, so the image needs
 * Node.js alone and holds no package of the console.
 */
export default defineConfig({
  entry: ["server/serve.ts"],
  format: "esm",
  platform: "node",
  outDir: "bundle",
  dts: false,
  fixedExtension: false,
  deps: { alwaysBundle: [/.*/u], onlyBundle: false },
});
