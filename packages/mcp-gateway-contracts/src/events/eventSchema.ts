import { z } from "zod";
import { eventSource } from "../eventSource.ts";
import type { McpGatewayEvent } from "../interfaces/McpGatewayEvent.ts";
import type { McpGatewayEventType } from "../interfaces/McpGatewayEventType.ts";
import { eventAudienceOf } from "./eventAudienceOf.ts";
import { eventCatalogue } from "./eventCatalogue.ts";
import { idSchema } from "./idSchema.ts";

/**
 * The actor of a pseudonymised event (ADR 0003 §2.5): a user as a pseudonym
 * without a display name, or a service account by its id.
 */
const pseudonymousActor = z.union([
  z.strictObject({ type: z.literal("user"), id: idSchema("psn"), pseudonymous: z.literal(true) }),
  z.strictObject({ type: z.literal("service_account"), id: idSchema("sac") }),
]);

/**
 * The real actor of an administrative event (ADR 0003 §2.3): a user, a
 * service account, or the gateway itself (`service`, `system`); never a
 * pseudonym.
 */
const accountableActor = z.union([
  z.strictObject({ type: z.literal("user"), id: idSchema("usr"), displayName: z.string().optional() }),
  z.strictObject({
    type: z.literal("service_account"),
    id: idSchema("sac"),
    displayName: z.string().optional(),
  }),
  z.strictObject({
    type: z.enum(["service", "system"]),
    id: z.string().min(1),
    displayName: z.string().optional(),
  }),
]);

/** One entry of `audience`. */
const audienceEntry = z.union([
  z.strictObject({ kind: z.enum(["user", "team"]), id: z.string() }),
  z.strictObject({ kind: z.literal("tenant") }),
  z.strictObject({ kind: z.literal("permission"), resource: z.string(), permission: z.string() }),
]);

/** The schema of a whole event of one type. */
function eventOf(type: McpGatewayEventType) {
  const definition = eventCatalogue[type];
  return z.strictObject({
    id: idSchema("evt"),
    type: z.literal(type),
    source: z.literal(eventSource),
    tenantId: idSchema("ten"),
    actor: definition.actor === "pseudonymous" ? pseudonymousActor : accountableActor,
    occurredAt: z.iso.datetime({ offset: true }),
    data: definition.data,
    audience: z.array(audienceEntry).optional(),
  });
}

/**
 * zod schema of every `FundusEvent` the gateway emits: the envelope with
 * `source: "fundus-mcp-gateway"` and a `tenantId`, the actor its type
 * requires (pseudonymised or accountable), the `data` of its type, and,
 * when set, exactly the `audience` of {@link eventAudienceOf}. The service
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
    if (event.audience === undefined) return;
    if (JSON.stringify(event.audience) !== JSON.stringify(eventAudienceOf(event.type, event.tenantId))) {
      context.addIssue({
        code: "custom",
        path: ["audience"],
        message: `must be the audience of ${event.type}.`,
      });
    }
  }) as unknown as z.ZodType<McpGatewayEvent>;
