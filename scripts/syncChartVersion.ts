/**
 * @file Runs after `changeset version`. Every chart is released with the
 * image of the same version, so the `version` and `appVersion` of the chart
 * of a deployable follow the version of the deployable: fundus-mcp-gateway,
 * the chart of service-mcp-gateway that also installs the rest, follows
 * service-mcp-gateway, module-mcp-gateway follows module-mcp-gateway, and
 * the dependency of fundus-mcp-gateway on module-mcp-gateway follows that
 * chart. `--check` only reports a mismatch (CI).
 */
import { readFileSync, writeFileSync } from "node:fs";

/** The version of the deployable in `apps/<name>`. */
function versionOf(name: string): string {
  const { version } = JSON.parse(readFileSync(`apps/${name}/package.json`, "utf8")) as {
    readonly version: string;
  };
  return version;
}

const service = versionOf("service-mcp-gateway");
const module = versionOf("module-mcp-gateway");

/** Sets `version` and `appVersion` of a Chart.yaml. */
function chartAt(chart: string, version: string): string {
  return chart
    .replace(/^version: .*$/mu, `version: ${version}`)
    .replace(/^appVersion: .*$/mu, `appVersion: "${version}"`);
}

/** Sets the `version` of the dependency on module-mcp-gateway. */
function moduleDependencyAt(chart: string): string {
  return chart.replace(/^(\s+- name: module-mcp-gateway\n\s+version: ).*$/mu, `$1${module}`);
}

const files: ReadonlyArray<readonly [string, (content: string) => string]> = [
  ["deploy/charts/module-mcp-gateway/Chart.yaml", (chart) => chartAt(chart, module)],
  ["deploy/charts/fundus-mcp-gateway/Chart.yaml", (chart) => moduleDependencyAt(chartAt(chart, service))],
];

for (const [file, sync] of files) {
  const content = readFileSync(file, "utf8");
  for (const field of [/^version: /mu, /^appVersion: /mu]) {
    if (!field.test(content)) throw new Error(`${file} has no ${field.source.slice(1, -2)} field.`);
  }
  const synced = sync(content);
  if (synced === content) {
    console.log(`${file} is in sync.`);
  } else if (process.argv.includes("--check")) {
    console.error(
      `${file} does not follow the versions of the deployables; run node scripts/syncChartVersion.ts.`,
    );
    process.exitCode = 1;
  } else {
    writeFileSync(file, synced);
    console.log(`Synced ${file}.`);
  }
}
