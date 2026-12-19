/**
 * The ids of a `filter[…]` list parameter, `undefined` without it.
 * @param query The query of the request.
 * @param name The filter's name.
 * @returns The ids, or `undefined`.
 */
export function fakeFilterOf(query: URLSearchParams, name: string): string[] | undefined {
  return query.get(`filter[${name}]`)?.split(",");
}
