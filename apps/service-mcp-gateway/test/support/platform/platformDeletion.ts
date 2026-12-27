import { waitUntil } from "@fundusstack/testing-sdk/steps";
import type { PlatformSession } from "./PlatformSession.ts";

/** The platform's API. */
const API = "/api/platform/v1";

/** How long the platform's deletion period of a run takes at most to pass, in milliseconds. */
const DELETION_PERIOD_TIMEOUT_MS = 10_000;

/** What a final deletion deletes: the tenant, or the data of the disabled product `mcp-gateway`. */
export type PlatformDeletion = "tenant" | "product";

/** The tenant whose deletion the operator starts or looks at, at the platform's base host. */
export interface DeletionTarget {
  readonly operator: PlatformSession;
  readonly baseHost: string;
  readonly tenantId: string;
}

/** The operator's resource of a deletion: the tenant, or the product of the tenant. */
function resourceOf(
  target: DeletionTarget,
  what: PlatformDeletion,
): { path: string; type: string; id: string } {
  const tenant = `${API}/tenants/${target.tenantId}`;
  return what === "tenant"
    ? { path: tenant, type: "tenants", id: target.tenantId }
    : { path: `${tenant}/products/mcp-gateway`, type: "products", id: "mcp-gateway" };
}

/** Changes the resource of a deletion with its current `ETag`; returns the status. */
async function change(
  target: DeletionTarget,
  what: PlatformDeletion,
  attributes: Record<string, unknown>,
): Promise<number> {
  const { path, type, id } = resourceOf(target, what);
  const request = { host: target.baseHost, path };
  const current = await target.operator.send({ ...request, method: "GET" });
  const answer = await target.operator.send({
    ...request,
    method: "PATCH",
    headers: { "if-match": current.headers["etag"] ?? "" },
    body: JSON.stringify({ data: { type, id, attributes } }),
  });
  return answer.status;
}

/**
 * Starts the final deletion of a tenant or of the product's data, as the
 * operator does in two steps: marks the tenant for deletion or disables the
 * product, then, once the run's short `deletionPeriod` has passed (`409`
 * until then), starts the final deletion, with which the platform emits
 * `platform.tenant.purge_due` or `platform.product.purge_due`.
 */
export async function startPlatformDeletion(target: DeletionTarget, what: PlatformDeletion): Promise<void> {
  const marked = await change(
    target,
    what,
    what === "tenant" ? { status: "deletion_due" } : { isEnabled: false },
  );
  if (marked !== 200)
    throw new Error(`Marking the ${what} of ${target.tenantId} for deletion answered ${marked}.`);
  const final = what === "tenant" ? { status: "being_deleted" } : { dataStatus: "being_deleted" };
  await waitUntil(
    async () => {
      const status = await change(target, what, final);
      if (status !== 200 && status !== 409)
        throw new Error(`Starting the final deletion answered ${status}.`);
      return status === 200 ? true : undefined;
    },
    {
      timeoutMs: DELETION_PERIOD_TIMEOUT_MS,
      intervalMs: 250,
      description: `the final deletion of the ${what}`,
    },
  );
}

/**
 * Whether the gateway confirmed a started final deletion: the tenant is gone
 * or no longer waits for `mcp-gateway`, or the product's data is deleted or
 * no longer waits for it (`unconfirmedServices`).
 */
export async function isPlatformDeletionConfirmed(
  target: DeletionTarget,
  what: PlatformDeletion,
): Promise<boolean> {
  const answer = await target.operator.send({
    host: target.baseHost,
    method: "GET",
    path: resourceOf(target, what).path,
  });
  if (answer.status === 404) return true;
  const { attributes } = (answer.json as { data: { attributes: DeletionAttributes } }).data;
  if (what === "product" && attributes.dataStatus === undefined) return true;
  return attributes.unconfirmedServices?.includes("mcp-gateway") === false;
}

/** The attributes of a tenant or a product that tell how far its final deletion is. */
interface DeletionAttributes {
  readonly dataStatus?: string;
  readonly unconfirmedServices?: readonly string[];
}
