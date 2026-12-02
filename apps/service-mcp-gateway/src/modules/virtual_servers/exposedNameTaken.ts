import { FundusError } from "@funduslabs/core";

/**
 * `409` `exposed_name_taken`: another tool of the virtual server is exposed
 * under the same name, such as a tool of a removed server whose successor
 * has the same prefix (ADR 0012 §4).
 */
export function exposedNameTaken(index?: number): FundusError {
  return new FundusError("exposed_name_taken", "Another tool of the virtual server has this exposed name.", {
    status: 409,
    details: {
      source: {
        pointer: index === undefined ? "/data/attributes/tools" : `/data/attributes/tools/${index}/toolId`,
      },
    },
  });
}
