import { fakeDocument } from "./fakeDocument.ts";
import { fakeResource } from "./fakeResource.ts";

/**
 * A list document of one page, without a next page.
 * @param type The type of the items.
 * @param items The items with their ids.
 * @returns The answer.
 */
export function fakeList(type: string, items: readonly { readonly id: string }[]): Response {
  return fakeDocument({
    data: items.map((item) => fakeResource(type, item)),
    links: { next: null, prev: null },
  });
}
