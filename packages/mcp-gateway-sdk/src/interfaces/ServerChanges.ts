import type { components } from "../generated/v1.ts";

/** The three shapes of the attributes of `PATCH /v1/servers/{id}`. */
type UpdateAttributes = components["schemas"]["ServersUpdateDocument"]["data"]["attributes"];

/** The attributes of one shape, each of the other shapes' excluded, so the shapes never mix. */
type Exclusive<TShape, TOther> = TShape & { readonly [Key in Exclude<keyof TOther, keyof TShape>]?: never };

type AttributeChanges = Extract<UpdateAttributes, { name?: string }>;
type StatusChange = Extract<UpdateAttributes, { status: string }>;
type ObserveModeChange = Extract<UpdateAttributes, { observed: boolean }>;

/**
 * What `servers.update` changes: name, description, owner or URL (a new
 * URL needs approval again), or the status on its own (`blocked`,
 * `approved`) with an optional `reason`, or observe mode on its own
 * (`observed`), never two of them.
 */
export type ServerChanges = Readonly<
  | Exclusive<AttributeChanges, StatusChange & ObserveModeChange>
  | Exclusive<StatusChange, AttributeChanges & ObserveModeChange>
  | Exclusive<ObserveModeChange, AttributeChanges & StatusChange>
>;
