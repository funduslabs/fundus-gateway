import type { RequestError } from "@fundusstack/server";

/**
 * `409` `exposed_name_taken`: another tool of the virtual server is exposed
 * under the same name, such as a tool of a removed server whose successor
 * has the same prefix.
 */
export function exposedNameTaken(index?: number): RequestError {
  return {
    code: "exposed_name_taken",
    detail: "Another tool of the virtual server has this exposed name.",
    source: {
      pointer: index === undefined ? "/data/attributes/tools" : `/data/attributes/tools/${index}/toolId`,
    },
  };
}
