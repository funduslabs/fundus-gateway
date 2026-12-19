import type { components } from "../generated/v1.ts";

/** The three shapes of the attributes of `PATCH /v1/servers/{id}`. */
type IServerUpdateAttributes = components["schemas"]["ServersUpdateDocument"] extends {
  readonly data: { readonly attributes: infer TAttributes };
}
  ? TAttributes
  : never;

/** The attributes of one shape, each of the other shapes' excluded, so the shapes never mix. */
type IExclusive<TShape, TOther> = TShape & { readonly [TKey in Exclude<keyof TOther, keyof TShape>]?: never };

/** The shape that changes name, description, owner or URL. */
type IAttributeChanges = Extract<IServerUpdateAttributes, { name?: string }>;

/** The shape that changes the status. */
type IStatusChange = Extract<IServerUpdateAttributes, { status: string }>;

/** The shape that switches observe mode. */
type IObserveModeChange = Extract<IServerUpdateAttributes, { observed: boolean }>; // oxlint-disable-line fundus/names -- API attribute, renamed with the API (FUN-262)

/**
 * What `servers.update` changes: name, description, owner or URL (a new
 * URL needs approval again), or the status on its own (`blocked`,
 * `approved`) with an optional `reason`, or observe mode on its own
 * (`observed`), never two of them.
 */
export type IServerChanges = Readonly<
  | IExclusive<IAttributeChanges, IStatusChange & IObserveModeChange>
  | IExclusive<IStatusChange, IAttributeChanges & IObserveModeChange>
  | IExclusive<IObserveModeChange, IAttributeChanges & IStatusChange>
>;
