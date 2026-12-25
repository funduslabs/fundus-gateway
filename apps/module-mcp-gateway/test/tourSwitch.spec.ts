import { type ChildProcess, spawn } from "node:child_process";
import { mkdtemp, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@fundusstack/module-sdk/playwright";

/** The module's folder, with its two builds and the bundled server. */
const MODULE = join(import.meta.dirname, "..");

/** The tour's start and its offer to the host, only in the build that has them. */
const TOUR_CODE = ["start-tour", "Tour of the MCP gateway"];

/** The server of the running test. */
let server: ChildProcess | undefined;

/**
 * A port that is free now.
 * @returns The port.
 */
async function freePort(): Promise<number> {
  const probe = createServer();
  await new Promise<void>((resolve) => probe.listen(0, "127.0.0.1", resolve));
  const address = probe.address();
  await new Promise((resolve) => probe.close(resolve));
  if (address === null || typeof address === "string") throw new Error("no port");
  return address.port;
}

/**
 * Starts the image's server with a section `moduleMcpGateway` of its
 * configuration, and reads the whole console from it as a browser could.
 * @param section The section, without the port.
 * @returns The code of every file the manifest names.
 */
async function servedCode(section: Record<string, unknown>): Promise<string> {
  const port = await freePort();
  const config = join(await mkdtemp(join(tmpdir(), "tour-switch-")), "fundus.config.yaml");
  // JSON is YAML.
  await writeFile(config, JSON.stringify({ moduleMcpGateway: { ...section, port } }));
  server = spawn(process.execPath, [join(MODULE, "bundle/serve.js")], {
    env: { ...process.env, FUNDUS_CONFIG: config },
    stdio: "ignore",
  });
  const base = `http://127.0.0.1:${port}`;
  await expect
    .poll(() =>
      fetch(`${base}/health/live`).then(
        ({ status }) => status,
        () => 0,
      ),
    )
    .toBe(200);
  const seen = new Set<string>(["mf-manifest.json"]);
  let code = "";
  // Follows every name of a script in what was read, from the manifest on.
  for (const path of seen) {
    const response = await fetch(`${base}/${path}`);
    if (!response.ok) continue;
    const text = await response.text();
    code += text;
    for (const [name] of text.matchAll(/static\/js\/[\w./-]+\.js/gu)) seen.add(name);
  }
  expect(seen.size).toBeGreaterThan(10);
  return code;
}

test.afterEach(() => {
  server?.kill();
  server = undefined;
});

test("the server serves the console without the guided tour unless it is configured", async () => {
  // The image's default is /srv, the copy of dist/.
  const code = await servedCode({ directory: join(MODULE, "dist") });
  expect(TOUR_CODE.filter((part) => code.includes(part))).toEqual([]);
});

test("the same server serves the guided tour once its configuration says so", async () => {
  const code = await servedCode({ directory: join(MODULE, "dist-tour") });
  expect(TOUR_CODE.filter((part) => code.includes(part))).toEqual(TOUR_CODE);
});
