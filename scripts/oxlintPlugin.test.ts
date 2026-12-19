// Tests of the rules of oxlintPlugin.ts: runs oxlint with only those rules on files written to a
// temporary folder and compares the lines it reports.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, describe, it } from "node:test";
import { deepStrictEqual } from "node:assert/strict";

const directory = mkdtempSync(join(tmpdir(), "oxlint-plugin-"));
after(() => rmSync(directory, { recursive: true, force: true }));

/** The lines that a rule of the plugin reports in a file at a path below the temporary folder. */
function reported(rule: string, path: string, source: string): number[] {
  const file = join(directory, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, source);
  const config = join(directory, ".oxlintrc.json");
  writeFileSync(
    config,
    JSON.stringify({
      jsPlugins: [join(import.meta.dirname, "oxlintPlugin.ts")],
      rules: { [`fundus/${rule}`]: "error" },
    }),
  );
  const result = spawnSync("oxlint", ["-c", config, "-f", "json", file], { encoding: "utf8" });
  if (result.error) throw result.error;
  const { diagnostics } = JSON.parse(result.stdout) as {
    diagnostics: { code: string; labels: { span: { line: number } }[] }[];
  };
  return diagnostics
    .filter((diagnostic) => diagnostic.code.includes(rule))
    .map((diagnostic) => diagnostic.labels[0]?.span.line ?? 0);
}

/** Imports of the module access, a file of shared/ and a package, written from a folder `depth` levels below src/. */
function importsFrom(depth: number): string {
  const up = "../".repeat(depth) || "./";
  return `import { a } from "${up}modules/access/services/a.ts";
import type { B } from "${up}modules/access/index.ts";
export { c } from "${up}shared/c.ts";
const d = await import("${up}modules/access/index.ts");
import { e } from "@fundusstack/core";
`;
}

void describe("fundus/no-module-import", () => {
  void it("forbids a module to import another module, also for types and dynamically", () => {
    deepStrictEqual(
      reported("no-module-import", "service/src/modules/billing/services/pay.ts", importsFrom(3)),
      [1, 2, 4],
    );
  });

  void it("allows a module to import itself and the folders at the top of src", () => {
    deepStrictEqual(
      reported("no-module-import", "service/src/modules/access/services/pay.ts", importsFrom(3)),
      [],
    );
  });

  void it("forbids a folder at the top of src other than the four to import a module", () => {
    deepStrictEqual(reported("no-module-import", "service/src/shared/x.ts", importsFrom(1)), [1, 2, 4]);
  });

  void it("allows routes, middleware, plugins, commands and files directly in src to import a module", () => {
    deepStrictEqual(reported("no-module-import", "service/src/routes/x.get.ts", importsFrom(1)), []);
    deepStrictEqual(reported("no-module-import", "service/src/middleware/01.x.ts", importsFrom(1)), []);
    deepStrictEqual(reported("no-module-import", "service/src/plugins/x.ts", importsFrom(1)), []);
    deepStrictEqual(reported("no-module-import", "service/src/commands/x.ts", importsFrom(1)), []);
    deepStrictEqual(reported("no-module-import", "service/src/x.ts", importsFrom(0)), []);
  });
});

void describe("fundus/no-foreign-table", () => {
  /** A file of the module `billing` that names a table in each of its lines. */
  const NAMES_TABLES = [
    'const own = "billing_invoice";',
    'const other = sql`SELECT * FROM "platform"."access_role"`;',
    "// access_role in a comment",
    'const prefixed = "access_role_permission";',
    'const code = "access_denied";',
    "",
  ].join("\n");

  /** Writes the migrations and the folders of the modules `access` and `billing` of a service. */
  const writeService = (service: string): void => {
    for (const module of ["access", "billing"]) {
      mkdirSync(join(directory, service, "src", "modules", module), { recursive: true });
    }
    mkdirSync(join(directory, service, "migrations"), { recursive: true });
    writeFileSync(
      join(directory, service, "migrations", "0000_initial.sql"),
      [
        'CREATE TABLE "platform"."billing_invoice" (id uuid);',
        'CREATE TABLE IF NOT EXISTS "platform"."access_role" (id uuid);',
        'CREATE TABLE "access_role_permission" (id uuid);',
      ].join("\n"),
    );
  };

  void it("forbids a module to name the table of another module, in strings and SQL", () => {
    writeService("table-service");
    deepStrictEqual(
      reported("no-foreign-table", "table-service/src/modules/billing/repositories/x.ts", NAMES_TABLES),
      [2, 4],
    );
  });

  void it("allows a module its own tables and a folder outside the modules every table", () => {
    writeService("own-service");
    deepStrictEqual(
      reported("no-foreign-table", "own-service/src/modules/access/repositories/x.ts", NAMES_TABLES),
      [1],
    );
    deepStrictEqual(reported("no-foreign-table", "own-service/src/repositories/x.ts", NAMES_TABLES), []);
  });

  void it("finds the owner of a table by the module's name in snake_case", () => {
    const service = "camel-service";
    for (const module of ["killSwitches", "servers"]) {
      mkdirSync(join(directory, service, "src", "modules", module), { recursive: true });
    }
    mkdirSync(join(directory, service, "migrations"), { recursive: true });
    writeFileSync(
      join(directory, service, "migrations", "0000_initial.sql"),
      'CREATE TABLE "mcp_gateway"."kill_switches_switch" (id uuid);\n',
    );
    const names = 'const table = "kill_switches_switch";\n';
    deepStrictEqual(
      reported("no-foreign-table", `${service}/src/modules/servers/repositories/x.ts`, names),
      [1],
    );
    deepStrictEqual(
      reported("no-foreign-table", `${service}/src/modules/killSwitches/repositories/x.ts`, names),
      [],
    );
  });
});

/** Writes a `package.json` whose `exports` name `src/index.ts`, below the temporary folder. */
function writeManifest(path: string): void {
  const file = join(directory, path, "package.json");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify({ exports: { ".": "./src/index.ts" } }));
}

const ONE_EXPORT = (name: string): string => `export const ${name} = 1;\n`;

void describe("fundus/file-layout", () => {
  const ok = (path: string): void => deepStrictEqual(reported("file-layout", path, ONE_EXPORT("x")), []);
  const bad = (path: string): void => deepStrictEqual(reported("file-layout", path, ONE_EXPORT("x")), [1]);

  void it("allows the folders of the table in src/ and in a module, with no folder in them", () => {
    ok("service-x/src/services/createUser.ts");
    ok("service-x/src/modules/billing/repositories/insertInvoice.ts");
    ok("service-x/src/locales/pt-BR/common.ts");
    ok("service-x/src/generated/any/depth/file.ts");
    bad("service-x/src/shared/createUser.ts");
    bad("service-x/src/modules/billing/handlers/pay.ts");
    bad("service-x/src/services/users/createUser.ts");
    bad("service-x/src/modules/billing/pay.ts");
    bad("service-x/src/modules/billing/routes/pay.ts");
    bad("service-x/src/modules/Billing/services/pay.ts");
  });

  void it("allows middleware/, plugins/ and commands/ only in a service", () => {
    ok("service-x/src/plugins/application.ts");
    bad("package-x/src/plugins/application.ts");
  });

  void it("allows only errorHandler.ts, commands.ts, entry files and declarations directly in src/", () => {
    ok("service-x/src/errorHandler.ts");
    ok("service-x/src/commands.ts");
    ok("service-x/src/env.d.ts");
    bad("service-x/src/outboxConsumers.ts");
    bad("package-x/src/commands.ts");
    writeManifest("package-y");
    ok("package-y/src/index.ts");
  });

  void it("checks the names of routes, middleware, plugins and server commands", () => {
    ok("service-x/src/routes/users/[id].get.ts");
    ok("service-x/src/routes/index.post.ts");
    ok("service-x/src/routes/.well-known/jwks/[...path].get.ts");
    bad("service-x/src/routes/users/[...path].get.ts");
    bad("service-x/src/routes/_openapi/users.get.ts");
    bad("service-x/src/routes/users.put.ts");
    ok("service-x/src/middleware/01.requestId.ts");
    bad("service-x/src/middleware/requestId.ts");
    bad("service-x/src/plugins/start-up.ts");
    ok("service-x/src/commands/reset-owner-access.ts");
    bad("service-x/src/commands/resetOwnerAccess.ts");
    bad("service-x/src/commands/interfaces/ServerCommand.ts");
  });

  void it("allows a .d.ts file only directly in src/", () => {
    bad("service-x/src/interfaces/env.d.ts");
  });
});

void describe("fundus/one-export", () => {
  const lines = (path: string, source: string): number[] => reported("one-export", path, source);

  void it("requires one export named like the file", () => {
    deepStrictEqual(lines("service-x/src/services/createUser.ts", "export function createUser() {}\n"), []);
    deepStrictEqual(lines("service-x/src/interfaces/User.ts", "export interface User {}\n"), []);
    deepStrictEqual(lines("service-x/src/services/createUser.ts", "export const other = 1;\n"), [1]);
    deepStrictEqual(
      lines("service-x/src/services/two.ts", "export const two = 1;\nexport const b = 2;\n"),
      [1],
    );
    deepStrictEqual(lines("service-x/src/services/none.ts", "const none = 1;\n"), [1]);
  });

  void it("counts the overloads of a function as one export", () => {
    const overloads =
      "export function copy(value: string): string;\nexport function copy(value: number): number;\n" +
      "export function copy(value: string | number): string | number {\n  return value;\n}\n";
    deepStrictEqual(lines("service-x/src/services/copy.ts", overloads), []);
  });

  void it("forbids re-exports outside entry files", () => {
    deepStrictEqual(
      lines("service-x/src/modules/billing/index.ts", 'export { pay } from "./pay.ts";\n'),
      [1],
    );
    writeManifest("package-z");
    deepStrictEqual(lines("package-z/src/index.ts", 'export { pay } from "./pay.ts";\n'), []);
  });

  void it("allows only export { … } from statements in an entry file", () => {
    writeManifest("package-y");
    const reExports = 'export { pay } from "./pay.ts";\nexport type { Bill } from "./Bill.ts";\n';
    deepStrictEqual(lines("package-y/src/index.ts", reExports), []);
    deepStrictEqual(lines("package-y/src/index.ts", `${reExports}export * from "./all.ts";\n`), [3]);
    deepStrictEqual(lines("package-y/src/index.ts", `import { a } from "./a.ts";\n${reExports}`), [1]);
    deepStrictEqual(lines("package-y/src/index.ts", `${reExports}export const b = 1;\n`), [3]);
  });

  void it("requires one export default in routes, middleware, plugins, commands and errorHandler.ts", () => {
    const handler = "export default function handler() {}\n";
    deepStrictEqual(lines("service-x/src/routes/users.get.ts", handler), []);
    deepStrictEqual(lines("service-x/src/commands/reset-owner-access.ts", handler), []);
    deepStrictEqual(lines("service-x/src/errorHandler.ts", handler), []);
    deepStrictEqual(lines("service-x/src/plugins/application.ts", "export const application = 1;\n"), [1]);
  });

  void it("forbids an export in src/commands.ts", () => {
    deepStrictEqual(lines("service-x/src/commands.ts", "run();\n"), []);
    deepStrictEqual(lines("service-x/src/commands.ts", "export const commands = 1;\n"), [1]);
  });

  void it("allows components named after the file in components/", () => {
    const card = "export function Card() {}\nexport function CardHeader() {}\n";
    deepStrictEqual(lines("package-x/src/components/Card.tsx", card), []);
    deepStrictEqual(lines("package-x/src/services/Card.ts", card), [1]);
  });
});
