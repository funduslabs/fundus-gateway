import { fakeDocument } from "./fakeDocument.ts";
import { fakeFailure } from "./fakeFailure.ts";

/** The folders of the platform's secrets the session may use and write to, by path. */
const FOLDERS = ["/finance", "/mcp"];

/** The secrets at the start, by folder; their values are never kept. */
const SECRETS = [
  { path: "/finance", name: "LEDGER_TOKEN" },
  { path: "/mcp", name: "JIRA_TOKEN" },
];

/** The id of a folder, made from its path. */
const idOf = (path: string): string => `folder${path.replaceAll("/", "-")}`;

/** A folder as the platform answers it. */
const folderOf = (path: string) => ({
  type: "secret-folders",
  id: idOf(path),
  attributes: { path, name: path.slice(1) },
});

/** A secret as the platform answers it. */
const secretOf = ({ path, name }: { readonly path: string; readonly name: string }) => ({
  type: "secrets",
  id: `secret${path.replaceAll("/", "-")}-${name}`,
  attributes: { path, name, reference: `secret:/${path}/${name}` },
});

/** Whether a value passes a comma-separated filter of the query. */
const passes = (query: URLSearchParams, filter: string, value: string): boolean =>
  query.get(`filter[${filter}]`)?.split(",").includes(value) ?? true;

/**
 * Answers like the platform's API of secrets, as `SecretField` asks it:
 * folders, secrets and a new secret. Only its name is kept.
 * @returns The answer to a request, `undefined` for another path; each call has a store of its own.
 */
export function fakeSecrets(): (request: Request) => Promise<Response | undefined> {
  const secrets = [...SECRETS];
  return async (request) => {
    const { pathname, searchParams: query } = new URL(request.url);
    const [, collection, id, child] =
      /^\/api\/platform\/v1\/(secret-folders|secrets)(?:\/([^/]+))?(?:\/(secrets))?$/u.exec(pathname) ?? [];
    if (collection === undefined) return undefined;
    const folder = FOLDERS.find((path) => idOf(path) === id);
    if (request.method === "POST" && child === "secrets" && folder !== undefined) {
      const { data } = (await request.json()) as { data: { attributes: { name: string } } };
      const created = { path: folder, name: data.attributes.name };
      secrets.push(created);
      return fakeDocument({ data: secretOf(created) }, 201);
    }
    if (id !== undefined) {
      return folder === undefined
        ? fakeFailure(404, "not_found")
        : fakeDocument({ data: folderOf(folder), meta: { rights: ["list", "write", "use"] } });
    }
    const data =
      collection === "secret-folders"
        ? FOLDERS.filter((path) => passes(query, "path", path)).map(folderOf)
        : secrets
            .filter((secret) => passes(query, "path", secret.path) && passes(query, "name", secret.name))
            .map(secretOf);
    return fakeDocument({ data, links: {} });
  };
}
