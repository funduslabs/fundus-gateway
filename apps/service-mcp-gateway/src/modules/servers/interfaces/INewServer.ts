import type { serversServer } from "../../../tables/serversServer.ts";

/** What `insertServer` writes; the tenant is the transaction's. */
export type INewServer = Omit<
  typeof serversServer.$inferInsert,
  "tenantId" | "createdAt" | "updatedAt" | "zedToken"
>;
