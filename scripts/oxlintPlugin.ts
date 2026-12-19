// The oxlint rules of 07 Code style that oxlint does not ship (§ 7.16), as a JS plugin. The rules follow the
// plugin of the fundusstack repository.
//
// fundus/no-module-import: no file in `src/modules/<a>/` imports a file in `src/modules/<b>/`, and no file in a
// folder at the top of `src/` other than `modules/`, `routes/`, `middleware/`, `plugins/` and `commands/` imports
// a file in `src/modules/` (§ 7.8 (4) and (5)).
// fundus/file-layout and fundus/one-export: the folders and files of § 7.2 to § 7.4, in oxlintLayout.ts.

import { posix } from "node:path";
import { fileLayout, oneExport } from "./oxlintLayout.ts";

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

export default {
  meta: { name: "fundus" },
  rules: {
    "no-module-import": noModuleImport,
    "file-layout": fileLayout,
    "one-export": oneExport,
  },
};
