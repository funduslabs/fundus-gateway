/**
 * A JSON:API resource object as `jsonApi.toResource` reads it: its
 * attributes, flat and not yet checked, and its id, which it has checked.
 */
export interface IResourceAttributes extends Readonly<Record<string, unknown>> {
  /** The id of the resource object, never empty. */
  readonly id: string;
}
