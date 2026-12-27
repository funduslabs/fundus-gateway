import { globSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { expect, test } from "@fundusstack/module-sdk/playwright";

const source = join(import.meta.dirname, "../src");

test("every class of the console is in the design system's stylesheet, as the module ships none", () => {
  const css = readFileSync(
    createRequire(import.meta.url).resolve("@fundusstack/module-sdk/styles/styles.css"),
    "utf8",
  ).replaceAll("\\", "");
  const files = globSync("**/*.{ts,tsx}", { cwd: source });
  const used = new Set(
    files
      .flatMap((file) => [
        ...readFileSync(join(source, file), "utf8").matchAll(/(?:className=|_CLASS = )"([^"]+)"/gu),
      ])
      .flatMap(([, classes]) => classes!.split(" ")),
  );

  expect(used.size).toBeGreaterThan(5);
  expect([...used].filter((name) => !css.includes(`.${name}`))).toEqual([]);
});
