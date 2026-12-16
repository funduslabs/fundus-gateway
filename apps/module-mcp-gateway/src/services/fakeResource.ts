/**
 * A resource object: `id`, `type` and the other members as attributes.
 * @param type The resource's type.
 * @param item The resource with its id.
 * @returns The resource object.
 */
export function fakeResource(type: string, { id, ...attributes }: { readonly id: string }): unknown {
  return { type, id, attributes };
}
