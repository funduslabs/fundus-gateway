import type { auditToolCallTotals } from "../../../tables/auditToolCallTotals.ts";

/** The stored answer for a tenant and day. */
export type IToolCallTotalsRow = Omit<typeof auditToolCallTotals.$inferSelect, "tenantId">;
