import { z } from "zod";
import { eventSource } from "../eventSource.ts";
import type { McpGatewayEvent } from "../interfaces/McpGatewayEvent.ts";
import type { McpGatewayEventType } from "../interfaces/McpGatewayEventType.ts";
import { eventAudienceOf } from "./eventAudienceOf.ts";
import { eventCatalogue } from "./eventCatalogue.ts";
import { idSchema } from "./idSchema.ts";

/** Every kind of actor, by id only: no display name in a gateway event (ADR G-0012 §9.1). */
const ACTORS = {
  pseudonym: z.strictObject({ type: z.literal("user"), id: idSchema("psn"), pseudonymous: z.literal(true) }),
  user: z.strictObject({ type: z.literal("user"), id: idSchema("usr") }),
  service_account: z.strictObject({ type: z.literal("service_account"), id: idSchema("sac") }),
  system: z.strictObject({ type: z.literal("system"), id: z.literal(eventSource) }),
};

/**
 * A service account using the gateway: with `act`, the OAuth application of
 * its token, when the token has one (ADR 0003 §2.5). A pseudonym never has
 * `act`.
 */
const SERVICE_ACCOUNT_IN_USE = z.strictObject({
  type: z.literal("service_account"),
  id: idSchema("sac"),
  act: z
    .string()
    .regex(/^[A-Za-z0-9_.:-]{1,128}$/u, "must be a client id.")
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
    resource: z.string().regex(/^[a-z_/]+:[A-Za-z0-9_]+$/u),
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
function eventOf(type: McpGatewayEventType) {
  const definition = eventCatalogue[type];
  return z.strictObject({
    id: idSchema("evt"),
    type: z.literal(type),
    source: z.literal(eventSource),
    tenantId: idSchema("ten"),
    actor: actorOf(definition.actors),
    occurredAt: z.iso.datetime({ offset: true }),
    data: definition.data,
    audience: z.array(audienceEntry),
  });
}

/**
 * zod schema of every `FundusEvent` the gateway emits: the envelope with
 * `source: "fundus-mcp-gateway"` and a `tenantId`, an actor its type
 * allows (by id only), the `data` of its type, and exactly the `audience`
 * of {@link eventAudienceOf}, in any order. The service
 * parses every event with it before it enqueues it; consumers may parse
 * what they receive.
 */
export const eventSchema: z.ZodType<McpGatewayEvent> = z
  .discriminatedUnion(
    "type",
    (Object.keys(eventCatalogue) as McpGatewayEventType[]).map((type) => eventOf(type)) as unknown as [
      ReturnType<typeof eventOf>,
      ...ReturnType<typeof eventOf>[],
    ],
  )
  .superRefine((event, context) => {
    const expected = audienceKeysOf(eventAudienceOf(event.type, event.tenantId));
    if (audienceKeysOf(event.audience) !== expected) {
      context.addIssue({
        code: "custom",
        path: ["audience"],
        message: `must be the audience of ${event.type}.`,
      });
    }
  }) as unknown as z.ZodType<McpGatewayEvent>;
