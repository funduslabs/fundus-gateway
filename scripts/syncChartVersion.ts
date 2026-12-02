/**
 * @file Runs after `changeset version` (ADR 0018). The chart
 * fundus-mcp-gateway is released with the image of the same version, so its
 * `version` and `appVersion` follow the version of service-mcp-gateway.
 * `--check` only reports a mismatch (CI).
 */
import { readFileSync, writeFileSync } from "node:fs";

const CHART = "deploy/charts/fundus-mcp-gateway/Chart.yaml";
const GATEWAY = "apps/service-mcp-gateway/package.json";

const { version } = JSON.parse(readFileSync(GATEWAY, "utf8")) as { readonly version: string };
const chart = readFileSync(CHART, "utf8");
for (const field of [/^version: /mu, /^appVersion: /mu]) {
  if (!field.test(chart)) throw new Error(`${CHART} has no ${field.source.slice(1, -2)} field.`);
}
const synced = chart
  .replace(/^version: .*$/mu, `version: ${version}`)
  .replace(/^appVersion: .*$/mu, `appVersion: "${version}"`);

if (synced === chart) {
  console.log(`${CHART} is at ${version}.`);
} else if (process.argv.includes("--check")) {
  console.error(`${CHART} is not at ${version}; run node scripts/syncChartVersion.ts.`);
  process.exitCode = 1;
} else {
  writeFileSync(CHART, synced);
  console.log(`Set ${CHART} to ${version}.`);
}
