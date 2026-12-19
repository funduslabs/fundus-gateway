/**
 * The attributes of a JSON:API request document.
 * @param request The request.
 * @returns The attributes of its `data`.
 */
export async function fakeAttributesOf(request: Request): Promise<Record<string, unknown>> {
  return ((await request.json()) as { data: { attributes: Record<string, unknown> } }).data.attributes;
}
