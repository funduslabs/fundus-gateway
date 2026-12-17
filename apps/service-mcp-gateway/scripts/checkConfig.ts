/**
 * @file Checks the gateway's section of a `fundus.config.yaml` against its
 * schema without its secrets: `node scripts/checkConfig.ts <file>
 * [NAME,…]`. The optional list names the environment variables the
 * deployment provides; a `${env:NAME}` reference outside it fails, so a
 * misspelled reference is found before a container starts. References not
 * set in this process, and `${file:/path}` references, get a placeholder of
 * the right shape (a `postgres://` URL for database URLs, a `redis://` URL
 * for Valkey URLs, a word otherwise). CI runs it on the file and the
 * Deployment the Helm chart renders.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadGatewayConfig } from "../src/config/loadGatewayConfig.ts";

const [file, provided] = process.argv.slice(2);
if (file === undefined) {
  console.error("Usage: node scripts/checkConfig.ts <fundus.config.yaml> [NAME,…]");
  process.exit(1);
}
const providedNames = provided === undefined ? undefined : new Set(provided.split(",").filter(Boolean));

/** A value of the shape the reference's name suggests. */
function placeholderFor(name: string): string {
  if (/database|journal/iu.test(name)) return "postgres://placeholder:placeholder@placeholder:5432/fundus";
  if (/webhook/iu.test(name)) return `whsec_${Buffer.alloc(32).toString("base64")}`;
  if (/valkey/iu.test(name)) return "redis://:placeholder@placeholder:6379";
  return "placeholder";
}

const environment: Record<string, string> = {};
let files = 0;
const content = readFileSync(file, "utf8").replaceAll(/\$\{file:([^}]+)\}/gu, (_reference, path: string) => {
  const name = `FUNDUS_CHECK_FILE_${files++}`;
  environment[name] = placeholderFor(path);
  return `\${env:${name}}`;
});
const references = new Set(
  [...content.matchAll(/\$\{env:([^}]+)\}/gu)]
    .map(([, name = ""]) => name)
    .filter((name) => environment[name] === undefined),
);
const unprovided = [...references].filter((name) => providedNames !== undefined && !providedNames.has(name));
if (unprovided.length > 0) {
  console.error(`${file} references variables the deployment does not set: ${unprovided.join(", ")}.`);
  process.exit(1);
}
for (const name of references) environment[name] = process.env[name] ?? placeholderFor(name);

const directory = mkdtempSync(join(tmpdir(), "fundus-config-"));
try {
  const copy = join(directory, "fundus.config.yaml");
  writeFileSync(copy, content);
  Object.assign(process.env, environment, { FUNDUS_CONFIG: copy });
  const loaded = loadGatewayConfig();
  if (!loaded.isOk) throw new Error(loaded.error.detail, { cause: loaded.error.cause });
  const config = loaded.value;
  console.log(
    `${file}: products.mcp-gateway is valid, ${config.upstream.protectedHosts.length} protected hosts.`,
  );
} finally {
  rmSync(directory, { recursive: true, force: true });
}
