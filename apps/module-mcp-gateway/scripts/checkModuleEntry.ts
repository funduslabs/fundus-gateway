/**
 * Checks both builds after `rsbuild build`, `dist/` and `dist-tour/`: each
 * exposes only `./module`, and importing the module configuration loads one
 * small file without page code. The pages, their texts and the libraries they
 * use stay behind the `load` of the routes plugin. Only `dist-tour/` holds the
 * guided tour. Fails the build otherwise.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** What the module configuration may weigh, minified. */
const MAX_ENTRY_BYTES = 8 * 1024;

/** Texts of pages (`pages.<area>.…` keys) that would show page code in the entry. */
const PAGE_TEXT = /["'`]pages\./u;

/** The action that starts the guided tour, only in the build that has it. */
const TOUR_CODE = "start-tour";

/** What is wrong with the build in a directory of the module. */
function problemsOf(directory: string, hasTour: boolean): string[] {
  const dist = join(import.meta.dirname, "..", directory);
  const manifest = JSON.parse(readFileSync(join(dist, "mf-manifest.json"), "utf8")) as {
    exposes: { name: string; assets: { js: { sync: string[] }; css: { sync: string[] } } }[];
  };
  const problems: string[] = [];
  const names = manifest.exposes.map((expose) => expose.name);
  if (names.join() !== "module") problems.push(`it exposes ${JSON.stringify(names)}, not only ["module"].`);
  const entry = manifest.exposes[0]?.assets;
  const files = [...(entry?.js.sync ?? []), ...(entry?.css.sync ?? [])];
  if (files.length !== 1)
    problems.push(`the module configuration loads ${files.length} files: ${files.join(", ")}.`);
  for (const file of files) {
    const code = readFileSync(join(dist, file), "utf8");
    if (code.length > MAX_ENTRY_BYTES)
      problems.push(`${file} has ${code.length} bytes, more than ${MAX_ENTRY_BYTES}.`);
    if (PAGE_TEXT.test(code)) problems.push(`${file} holds texts of pages.`);
  }
  const holdsTour = readdirSync(dist, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".js"))
    .some((file) => readFileSync(join(dist, file), "utf8").includes(TOUR_CODE));
  if (holdsTour !== hasTour) problems.push(`it ${holdsTour ? "holds" : "lacks"} the guided tour.`);
  return problems.map((problem) => `${directory}/: ${problem}`);
}

const problems = [...problemsOf("dist", false), ...problemsOf("dist-tour", true)];
if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log("Both builds load ./module as one small file; only dist-tour/ holds the guided tour.");
