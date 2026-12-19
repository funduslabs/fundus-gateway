import { z } from "zod";
import type { IMcpGatewayEvent } from "../interfaces/IMcpGatewayEvent.ts";
import type { IMcpGatewayEventType } from "../interfaces/IMcpGatewayEventType.ts";
import { eventTypes } from "../events/eventTypes.ts";
import { eventAudienceOf } from "../services/eventAudienceOf.ts";
import { eventCatalogue } from "../events/eventCatalogue.ts";
import { idSchema } from "./idSchema.ts";

/** Every kind of actor, by id only: no display name in a gateway event. The platform's ids are UUIDv7. */
const ACTORS = {
  pseudonym: z.strictObject({ type: z.literal("user"), id: idSchema("psn") }),
  user: z.strictObject({ type: z.literal("user"), id: z.uuidv7("must be a UUIDv7.") }),
  service_account: z.strictObject({ type: z.literal("service_account"), id: z.uuidv7("must be a UUIDv7.") }),
  system: z.strictObject({ type: z.literal("system") }),
};

/**
 * A service account using the gateway: with `act`, the OAuth application of
 * its token (`sub`, its client id), when the token has one. A pseudonym
 * never has `act`.
 */
const SERVICE_ACCOUNT_IN_USE = ACTORS.service_account.extend({
  act: z
    .strictObject({ sub: z.string().regex(/^[A-Za-z0-9_.:-]{1,128}$/u, "must be a client id.") })
    .optional(),
});

/** Schema of the actor kinds an event type allows. */
function actorOf(kinds: readonly (keyof typeof ACTORS)[]) {
  const usage = kinds.includes("pseudonym");
  return z.union(
    kinds.map((kind) => (usage && kind === "service_account" ? SERVICE_ACCOUNT_IN_USE : ACTORS[kind])),
  );
}

/** One entry of `audience`. */
const audienceEntry = z.union([
  z.strictObject({ kind: z.enum(["user", "team"]), id: z.string().min(1) }),
  z.strictObject({ kind: z.literal("tenant") }),
  z.strictObject({
    kind: z.literal("permission"),
    resource: z.string().regex(/^[a-z_/]+:[A-Za-z0-9_-]+$/u),
    permission: z.string().regex(/^[a-z][a-z0-9_]*$/u),
  }),
]);

/** An audience as a sorted list of entries, each a tuple of its members, independent of order. */
function audienceKeysOf(audience: readonly z.output<typeof audienceEntry>[]): string {
  const entries = audience.map((entry) =>
    JSON.stringify(
      entry.kind === "permission"
        ? [entry.kind, entry.resource, entry.permission]
        : entry.kind === "tenant"
          ? [entry.kind]
          : [entry.kind, entry.id],
    ),
  );
  return JSON.stringify(entries.toSorted());
}

/** The schema of a whole event of one type. */
function eventOf(type: IMcpGatewayEventType) {
  const definition = eventCatalogue[type];
  return z.strictObject({
    id: z.string().min(1),
    type: z.literal(type),
    tenantId: z.string().min(1),
    occurredAt: z.iso.datetime({ offset: true }),
    actor: actorOf(definition.actors),
    data: definition.data,
    audience: z.array(audienceEntry),
  });
}

/** The schema of every event type, one per type, in the order of the catalogue. */
const [firstEventSchema, ...otherEventSchemas] = eventTypes.map((type) => eventOf(type));
if (firstEventSchema === undefined) throw new Error("The event catalogue lists no event type.");

/**
 * zod schema of every event the gateway emits, in the plain envelope of
 * the platform's webhooks and realtime channel: exactly `id`, `type`,
 * `tenantId`, `occurredAt`, `actor`, `data` and `audience`. The actor is
 * one its type allows, by id only; `data` is that of its type; and the
 * audience is exactly that of {@link eventAudienceOf}, in any order. The
 * service parses every event with it before it enqueues it; consumers may
 * parse what they receive. Its output is the event as parsed, typed as the
 * {@link IMcpGatewayEvent} of its type, which zod cannot infer from the union.
 */
export const eventSchema: z.ZodType<IMcpGatewayEvent> = z
  .discriminatedUnion("type", [firstEventSchema, ...otherEventSchemas])
  .superRefine((event, context) => {
    const expected = audienceKeysOf(eventAudienceOf(event.type, event.tenantId));
    if (audienceKeysOf(event.audience) !== expected) {
      context.addIssue({
        code: "custom",
        path: ["audience"],
        message: `must be the audience of ${event.type}.`,
      });
    }
  })
  .pipe(z.custom<IMcpGatewayEvent>());
