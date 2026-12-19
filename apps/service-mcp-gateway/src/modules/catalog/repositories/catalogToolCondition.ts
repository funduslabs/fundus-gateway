import { and, eq, inArray, type SQL } from "drizzle-orm";
import { serversServer } from "../../servers/tables/serversServer.ts";
import { serversTool } from "../../servers/tables/serversTool.ts";
import { catalogToolStatuses } from "../constants/catalogToolStatuses.ts";

/**
 * Which selected tools are in the catalog: only approved
 * tools, or tools whose changed definition awaits approval, of an
 * `approved` server; a blocked, rejected or removed server shows nothing.
 * Whether a kill switch stopped a tool or its server is not read here:
 * SpiceDB's `tool#available` decides, and the catalog hides what it denies
 * (`toolAccessOf`).
 */
export const catalogToolCondition: SQL = and(
  eq(serversServer.status, "approved"),
  inArray(serversTool.status, [...catalogToolStatuses]),
) as SQL;
