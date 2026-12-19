import { sql, type SQL } from "drizzle-orm";
import { approvalsRequest } from "../../../tables/approvalsRequest.ts";

/** The sort expressions of approvals; timestamps in milliseconds, the precision of cursors. */
export const approvalSortColumns: Readonly<Record<string, SQL>> = {
  createdAt: sql`date_trunc('milliseconds', ${approvalsRequest.createdAt})`,
  id: sql`${approvalsRequest.id}`,
};
