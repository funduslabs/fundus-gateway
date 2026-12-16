/**
 * Checks the build in `dist/` after `rsbuild build`: it exposes only
 * `./module`, and importing the module configuration loads one small file
 * without page code. The pages, their texts and the libraries they use stay
 * behind the `load` of the routes plugin. Fails the build otherwise.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

/** What the module configuration may weigh, minified. */
const MAX_ENTRY_BYTES = 8 * 1024;

/** Texts of pages (`pages.<area>.…` keys) that would show page code in the entry. */
const PAGE_TEXT = /["'`]pages\./u;

const dist = join(import.meta.dirname, "..", "dist");
const manifest = JSON.parse(readFileSync(join(dist, "mf-manifest.json"), "utf8")) as {
  exposes: { name: string; assets: { js: { sync: string[] }; css: { sync: string[] } } }[];
};

const problems: string[] = [];
const names = manifest.exposes.map((expose) => expose.name);
if (names.join() !== "module")
  problems.push(`The build exposes ${JSON.stringify(names)}, not only ["module"].`);
const entry = manifest.exposes[0]?.assets;
const files = [...(entry?.js.sync ?? []), ...(entry?.css.sync ?? [])];
if (files.length !== 1)
  problems.push(`The module configuration loads ${files.length} files: ${files.join(", ")}.`);
for (const file of files) {
  const code = readFileSync(join(dist, file), "utf8");
  if (code.length > MAX_ENTRY_BYTES)
    problems.push(`${file} has ${code.length} bytes, more than ${MAX_ENTRY_BYTES}.`);
  if (PAGE_TEXT.test(code)) problems.push(`${file} holds texts of pages.`);
}

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`./module loads ${files.join(", ")} only.`);
