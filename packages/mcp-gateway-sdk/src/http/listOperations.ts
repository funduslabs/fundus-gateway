import type { GatewayPage } from "../interfaces/GatewayPage.ts";
import type { ListOperations } from "../interfaces/ListOperations.ts";
import { readPages } from "./readPages.ts";

/**
 * `list` and `page` of a list, both on the request of one page. The
 * resource of every list operation of the gateway is built with it:
 * `...listOperations((input, after, signal) => readResourcePage(…))`.
 */
export function listOperations<TInput, TItem>(
  readPage: (
    input: TInput | undefined,
    after: string | undefined,
    signal: AbortSignal | undefined,
  ) => Promise<GatewayPage<TItem>>,
): ListOperations<TInput, TItem> {
  return {
    list: (input) => readPages((after) => readPage(input, after, undefined)),
    page: (input) => readPage(input, input?.after, input?.signal),
  };
}
