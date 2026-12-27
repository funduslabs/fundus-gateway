import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * `409` `exposed_name_taken`: another tool of the virtual server is exposed
 * under the same name, such as a tool of a removed server whose successor
 * has the same prefix.
 *
 * @param index - The position of the clashing tool in the request's `tools`, when known.
 * @returns The request error, pointing at that tool's ID, or at `tools` without an index.
 */
export function exposedNameTaken(index?: number): IRequestError {
  return {
    code: "exposed_name_taken",
    detail: "Another tool of the virtual server has this exposed name.",
    source: {
      pointer: index === undefined ? "/data/attributes/tools" : `/data/attributes/tools/${index}/toolId`,
    },
  };
}
