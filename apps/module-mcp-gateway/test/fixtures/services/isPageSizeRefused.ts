import document from "../../../../service-mcp-gateway/openapi/v1.json" with { type: "json" };

/** A parameter of the OpenAPI document, or the reference to a shared one. */
interface IDocumentedParameter {
  readonly $ref?: string;
  readonly name?: string;
  readonly schema?: { readonly minimum?: number; readonly maximum?: number };
}

const shared = document.components.parameters as Readonly<Record<string, IDocumentedParameter>>;

/** The `page[size]` of every list, with the pattern of the list's path. */
const pageSizes = Object.entries(
  document.paths as Readonly<
    Record<string, { readonly get?: { readonly parameters?: readonly IDocumentedParameter[] } }>
  >,
).flatMap(([path, { get }]) => {
  const parameter = (get?.parameters ?? [])
    .map((candidate) =>
      candidate.$ref === undefined ? candidate : shared[candidate.$ref.split("/").at(-1)!],
    )
    .find((candidate) => candidate?.name === "page[size]");
  return parameter?.schema === undefined
    ? []
    : [{ path: new RegExp(`^${path.replaceAll(/\{[^}]+\}/gu, "[^/]+")}$`, "u"), ...parameter.schema }];
});

/**
 * Whether the gateway answers `400` to a request because of its page size,
 * as its OpenAPI document says for each list.
 * @param request The method and the URL of the request.
 * @returns Whether it asks for a page the list does not answer.
 */
export function isPageSizeRefused({ method, url }: Pick<Request, "method" | "url">): boolean {
  const { pathname, searchParams } = new URL(url);
  const asked = searchParams.get("page[size]");
  if (method !== "GET" || asked === null) return false;
  const list = pageSizes.find(({ path }) => path.test(pathname));
  if (list === undefined) return false;
  return Number(asked) > (list.maximum ?? Infinity) || Number(asked) < (list.minimum ?? 0);
}
