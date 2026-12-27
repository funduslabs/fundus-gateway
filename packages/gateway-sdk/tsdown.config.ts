import { defineConfig, type UserConfig } from "tsdown";

const config: UserConfig = defineConfig({
  entry: ["src/index.ts", "src/react.ts", "src/contracts.ts", "src/extension-points.ts"],
  format: "esm",
  platform: "neutral",
  dts: true,
  fixedExtension: false,
});

export default config;
