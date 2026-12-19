import { and, eq } from "drizzle-orm";
import { serversServer } from "../../servers/tables/serversServer.ts";
import { serversTool } from "../../servers/tables/serversTool.ts";
import { virtualServersTool } from "../../virtualServers/tables/virtualServersTool.ts";

/**
 * The join of a selected tool to its stored tool and server: the tool is
 * still stored with the server it was selected from, of the same tenant.
 */
export const catalogToolJoin = {
  tool: and(
    eq(serversTool.tenantId, virtualServersTool.tenantId),
    eq(serversTool.id, virtualServersTool.toolId),
    eq(serversTool.serverId, virtualServersTool.serverId),
  ),
  server: and(eq(serversServer.tenantId, serversTool.tenantId), eq(serversServer.id, serversTool.serverId)),
};
