import type { components } from "../openapi/v1.ts";

/** The two shapes of the attributes of `PATCH /v1/servers/{id}`. */
type UpdateAttributes = components["schemas"]["ServersUpdateDocument"]["data"]["attributes"];

/** The attributes of one shape, each of the other shape's excluded, so the two never mix. */
type Exclusive<TShape, TOther> = TShape & { readonly [Key in Exclude<keyof TOther, keyof TShape>]?: never };

type AttributeChanges = Extract<UpdateAttributes, { name?: string }>;
type StatusChange = Extract<UpdateAttributes, { status: string }>;

/**
 * What `servers.update` changes: name, description, owner or URL (a new
 * URL needs approval again), or the status on its own (`blocked`,
 * `approved`) with an optional `reason`, never both.
 */
export type ServerChanges = Readonly<
  Exclusive<AttributeChanges, StatusChange> | Exclusive<StatusChange, AttributeChanges>
>;
