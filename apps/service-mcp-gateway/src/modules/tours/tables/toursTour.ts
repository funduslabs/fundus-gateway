import { sql } from "drizzle-orm";
import { check, primaryKey, text } from "drizzle-orm/pg-core";
import type { ITourCall, ITourFocus, ITourStep } from "@fundusstack/mcp-gateway-contracts";
import { mcpGatewaySchema } from "../../../tables/mcpGatewaySchema.ts";
import { tenantIsolationPolicy } from "../../../tables/tenantIsolationPolicy.ts";
import type { ITourStatus } from "../interfaces/ITourStatus.ts";

/**
 * How far a person got in the guided tour, so that they can continue it in
 * another browser. A person has a row from the first start on; it goes with
 * the person and with the tenant. It holds no times: nobody needs them to
 * continue.
 */
export const toursTour = mcpGatewaySchema.table(
  "tours_tour",
  {
    /** The tenant the row belongs to. */
    tenantId: text("tenant_id").notNull(),
    /** The platform's id of the person. */
    userId: text("user_id").notNull(),
    /** Where the person stands; without a row it is `not_started`. */
    status: text("status").$type<Exclude<ITourStatus, "not_started">>().notNull(),
    /** What the person wants to see, a key of `TOUR_STEPS`. */
    focus: text("focus").$type<ITourFocus>().notNull(),
    /** The step they are at, one of the focus. */
    step: text("step").$type<ITourStep>().notNull(),
    /** How they made their own tool call: `none`, `client` or `browser`. */
    call: text("call").$type<ITourCall>().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.userId] }),
    check("tours_tour_status", sql`status in ('running', 'left', 'finished')`),
    check("tours_tour_call", sql`call in ('none', 'client', 'browser')`),
    tenantIsolationPolicy(),
  ],
);
