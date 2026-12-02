import { objectPermissions } from "@funduslabs/mcp-gateway-contracts";
import { createCollectionDocument, type OperationResult } from "@funduslabs/server";
import { holdsObjectPermission } from "../../../shared/access/holdsObjectPermission.ts";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import { publicUrlOf } from "../../../shared/http/publicUrlOf.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { findServer } from "../repositories/findServer.ts";
import { findServerTools } from "../repositories/findServerTools.ts";
import { recommendationsEtagOf } from "./recommendationsEtagOf.ts";
import { recommendationsOfServer } from "./recommendationsOfServer.ts";

/**
 * `listRecommendedPermissions`: the recommended permissions of the
 * server's template, resolved against its tools (ADR 0010 §6). Granting is
 * managing the server, so reading what to grant needs
 * `mcp_gateway/server#manage` (docs/api.md rule 4); a server that is
 * missing, of another tenant or not manageable is `404`. The `ETag`
 * covers the server's version and the resolved recommendations; applying
 * them needs it as `If-Match`.
 */
export async function listRecommendedPermissions(
  context: RequestContext,
  serverId: string,
): Promise<OperationResult> {
  if (!(await holdsObjectPermission(context, objectPermissions.serverManage, serverId))) {
    throw notFoundError("The server");
  }
  const resolved = await withTenantTransaction(context, async (transaction) => {
    const server = await findServer(transaction, { serverId });
    if (server === undefined) return undefined;
    const resources = recommendationsOfServer(
      context.templates,
      server,
      await findServerTools(transaction, serverId),
    );
    return { resources, etag: recommendationsEtagOf(server, resources) };
  });
  if (resolved === undefined) throw notFoundError("The server");
  return {
    status: 200,
    document: createCollectionDocument({ resources: resolved.resources, url: publicUrlOf(context.url) }),
    headers: { ETag: resolved.etag },
  };
}
