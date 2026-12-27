import type { IApiError } from "@fundusstack/platform-sdk/api";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";

/**
 * Every item of an iteration of results, in order, or the first failure
 * (`Array.fromAsync` for the SDK's ES2023 target).
 *
 * @param items - The iteration, such as `list()` of a resource.
 * @returns Every item, or the error that ended the iteration.
 */
export async function collect<TItem>(
  items: AsyncIterable<IResult<TItem, IApiError>>,
): Promise<IResult<TItem[], IApiError>> {
  const collected: TItem[] = [];
  for await (const item of items) {
    if (!item.isOk) return err(item.error);
    collected.push(item.value);
  }
  return ok(collected);
}
