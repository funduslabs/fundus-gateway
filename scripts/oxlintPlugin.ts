// The oxlint rules of 07 Code style that oxlint does not ship (§ 7.16), as a JS plugin. The rules follow the
// plugin of the fundusstack repository.
//
// fundus/no-module-import: no file in `src/modules/<a>/` imports a file in `src/modules/<b>/`, and no file in a
// folder at the top of `src/` other than `modules/`, `routes/`, `middleware/`, `plugins/` and `commands/` imports
// a file in `src/modules/` (§ 7.8 (4) and (5)).
// fundus/no-foreign-table: no string in `src/modules/<a>/` names a table of the module `<b>`, a table that the
// service's `migrations/*.sql` create and whose name starts with `<b>_`, `<b>` in snake_case (§ 7.8 (4)).
// fundus/file-layout and fundus/one-export: the folders and files of § 7.2 to § 7.4, in oxlintLayout.ts.
// fundus/names and fundus/types: the names of § 7.6 (1) and (3) and the types of § 7.7 (1) and (3), in oxlintNames.ts.
// fundus/jsdoc: the documentation comments of § 7.13, in oxlintJsdoc.ts.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { posix } from "node:path";
import { jsdoc } from "./oxlintJsdoc.ts";
import { fileLayout, oneExport } from "./oxlintLayout.ts";
import { names, types } from "./oxlintNames.ts";

type Node = { type: string; parent?: Node; [key: string]: unknown };
type Context = {
  filename: string;
  report: (problem: { node: Node; message: string }) => void;
};

/** Whether a value is a node of the syntax tree. */
function isNode(value: unknown): value is Node {
  return typeof value === "object" && value !== null && "type" in value && typeof value.type === "string";
}

/** The child node under a key. */
function childOf(node: Node, key: string): Node | undefined {
  const value = node[key];
  return isNode(value) ? value : undefined;
}

/** Top folders of `src/` whose files may import a file in `src/modules/` (§ 7.8 (5)). */
const COMBINING_FOLDERS = new Set(["modules", "routes", "middleware", "plugins", "commands"]);

/** The path of a file inside the `src/` of its deployable or package, split into folders and file name. */
function partsInSource(path: string): string[] | undefined {
  const index = path.lastIndexOf("/src/");
  return index === -1 ? undefined : path.slice(index + "/src/".length).split("/");
}

/** The module (`src/modules/<domain>/`) a path inside `src/` lies in. */
function moduleOf(parts: string[]): string | undefined {
  return parts[0] === "modules" && parts.length > 1 ? parts[1] : undefined;
}

/** Why an import from one path inside `src/` of a file at another breaks § 7.8 (4) or (5). */
function moduleImportProblem(from: string[], to: string[]): string | undefined {
  const target = moduleOf(to);
  if (target === undefined) return undefined;
  const source = moduleOf(from);
  if (source === undefined) {
    if (from.length < 2 || COMBINING_FOLDERS.has(from[0] ?? "")) return undefined;
    return `Only modules/, routes/, middleware/, plugins/ and commands/ may import from src/modules/ (07 Code style § 7.8 (5)).`;
  }
  if (source === target) return undefined;
  return `The module ${source} must not import from the module ${target} (07 Code style § 7.8 (4)).`;
}

const IMPORT_NODES = [
  "ImportDeclaration",
  "ExportNamedDeclaration",
  "ExportAllDeclaration",
  "ImportExpression",
];

const noModuleImport = {
  create(context: Context) {
    const filename = context.filename.replaceAll("\\", "/");
    const from = partsInSource(filename);
    if (from === undefined) return {};
    const check = (node: Node) => {
      const source = childOf(node, "source");
      const value = source?.type === "Literal" ? source["value"] : undefined;
      if (typeof value !== "string" || !value.startsWith(".")) return;
      const to = partsInSource(posix.join(posix.dirname(filename), value));
      const message = to === undefined ? undefined : moduleImportProblem(from, to);
      if (source !== undefined && message !== undefined) context.report({ node: source, message });
    };
    return Object.fromEntries(IMPORT_NODES.map((type) => [type, check]));
  },
};

/** A table that a migration creates, with or without its schema. */
const CREATE_TABLE = /CREATE TABLE (?:IF NOT EXISTS )?(?:"\w+"\.)?"(\w+)"/g;

/** The tables that the migrations of a service create, by the service's folder. */
const tablesOfService = new Map<string, string[]>();

/** The tables that the `.sql` files in `migrations/` of a service create. */
function tablesOf(service: string): string[] {
  const known = tablesOfService.get(service);
  if (known !== undefined) return known;
  const folder = posix.join(service, "migrations");
  const files = existsSync(folder) ? readdirSync(folder).filter((name) => name.endsWith(".sql")) : [];
  const tables = files.flatMap((name) =>
    [...readFileSync(posix.join(folder, name), "utf8").matchAll(CREATE_TABLE)].map((match) => match[1] ?? ""),
  );
  tablesOfService.set(service, tables);
  return tables;
}

/** The prefix of a module's tables: its name in snake_case (`killSwitches` owns `kill_switches_…`). */
function tablePrefixOf(module: string): string {
  return `${module.replaceAll(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)}_`;
}

/** The module that owns a table: the longest module name whose prefix starts it. */
function ownerOf(table: string, modules: string[]): string | undefined {
  return modules
    .filter((module) => table.startsWith(tablePrefixOf(module)))
    .toSorted((left, right) => right.length - left.length)[0];
}

const noForeignTable = {
  create(context: Context) {
    const filename = context.filename.replaceAll("\\", "/");
    const parts = partsInSource(filename);
    const source = parts === undefined ? undefined : moduleOf(parts);
    if (source === undefined) return {};
    const service = filename.slice(0, filename.lastIndexOf("/src/"));
    const modulesFolder = posix.join(service, "src", "modules");
    const modules = readdirSync(modulesFolder, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);
    const foreign = tablesOf(service)
      .map((table) => ({ table, owner: ownerOf(table, modules) }))
      .filter((entry) => entry.owner !== undefined && entry.owner !== source)
      .map((entry) => ({ ...entry, pattern: new RegExp(`\\b${entry.table}\\b`) }));
    if (foreign.length === 0) return {};
    const check = (node: Node, text: unknown) => {
      if (typeof text !== "string") return;
      for (const { table, owner, pattern } of foreign) {
        if (!pattern.test(text)) continue;
        const message = `The module ${source} must not name the table ${table} of the module ${owner} (07 Code style § 7.8 (4)).`;
        context.report({ node, message });
      }
    };
    return {
      Literal: (node: Node) => check(node, node["value"]),
      TemplateElement: (node: Node) => {
        const value = node["value"];
        check(node, typeof value === "object" && value !== null && "raw" in value ? value.raw : undefined);
      },
    };
  },
};

export default {
  meta: { name: "fundus" },
  rules: {
    "no-module-import": noModuleImport,
    "no-foreign-table": noForeignTable,
    "file-layout": fileLayout,
    "one-export": oneExport,
    names,
    types,
    jsdoc,
  },
};
