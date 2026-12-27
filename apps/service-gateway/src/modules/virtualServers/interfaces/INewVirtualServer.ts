import type { virtualServersServer } from "../../../tables/virtualServersServer.ts";

/** What `insertVirtualServer` writes; the tenant is the transaction's. */
export type INewVirtualServer = Omit<
  typeof virtualServersServer.$inferInsert,
  "tenantId" | "createdAt" | "updatedAt"
>;
