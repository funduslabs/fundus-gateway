import type { permissionsGrant } from "../../../tables/permissionsGrant.ts";

/** What `insertGrant` writes; the tenant is the transaction's. */
export type INewGrant = Omit<typeof permissionsGrant.$inferInsert, "tenantId" | "createdAt" | "revokedAt">;
