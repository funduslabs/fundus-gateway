/**
 * @file Fails when a chart of deploy/charts/ installs a `fundus-platform`
 * other than the version of `@fundusstack/module-sdk` in the catalog
 * (policy 05 § 5.1 (7)). The module SDK is released in one version with the
 * platform, and a module built against it requires `^<that version>` of the
 * host's singleton. Under 1.0 that range takes no other minor version, so a
 * console of another platform refuses to load the module (check:push).
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";

const SDK = "@fundusstack/module-sdk";
const PLATFORM_CHART = "fundus-platform";

/** The exact catalog version of the module SDK, undefined when the catalog has none. */
function sdkVersion(): string | undefined {
  const workspace = readFileSync("pnpm-workspace.yaml", "utf8");
  return /^\s+"@fundusstack\/module-sdk":\s*"?([^"\s#]+)"?/m.exec(workspace)?.[1];
}

/** The version of every dependency `fundus-platform` of the charts of deploy/charts/, by Chart.yaml. */
function platformPins(): Array<{ readonly file: string; readonly version: string }> {
  if (!existsSync("deploy/charts")) return [];
  return readdirSync("deploy/charts")
    .map((name) => `deploy/charts/${name}/Chart.yaml`)
    .filter((file) => existsSync(file))
    .flatMap((file) => {
      const chart = readFileSync(file, "utf8");
      const pattern = new RegExp(
        `-\\s+name:\\s*${PLATFORM_CHART}\\s*\\n\\s+version:\\s*"?([^"\\s#]+)"?`,
        "g",
      );
      return [...chart.matchAll(pattern)].map((match) => ({ file, version: String(match[1]) }));
    });
}

const sdk = sdkVersion();
const pins = platformPins();
if (pins.length > 0 && sdk === undefined) {
  console.error(`The charts install ${PLATFORM_CHART}, but pnpm-workspace.yaml has no catalog entry ${SDK}.`);
  process.exitCode = 1;
}
for (const { file, version } of pins) {
  if (version === sdk) {
    console.log(`${file} installs ${PLATFORM_CHART} ${version}, the version of ${SDK}.`);
  } else {
    console.error(
      `${file} installs ${PLATFORM_CHART} ${version}, but the catalog builds the modules against ${SDK} ${String(sdk)}; ` +
        `raise both to the same release, or the console refuses to load the modules.`,
    );
    process.exitCode = 1;
  }
}
