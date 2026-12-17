import { type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import type { ToolGrantInput } from "../interfaces/ToolGrantInput.ts";
import { grantEventDataOf } from "../mappers/grantEventDataOf.ts";
import { insertNewGrants } from "../repositories/insertNewGrants.ts";
import { queueGrantWrites } from "./queueGrantChange.ts";
import { createUuidV7 } from "../../../shared/ids/createUuidV7.ts";

/**
 * Grants `call` on tools of one server inside the caller's tenant
 * transaction, for another module's confirmed action (the recommended
 * permissions of a template): stores each new grant, emits its
 * `mcp-gateway.permission.granted` and queues one relationship write for
 * them, so they are listed and revoked like every other grant. A grant
 * that exists already is left as it is. The caller has checked
 * `server#manage` and that every subject belongs to the tenant, and
 * applies the returned outbox message ids after the commit.
 */
export async function recordToolGrants(
  transaction: TenantTransaction,
  input: ToolGrantInput,
): Promise<IResult<string[], RequestError>> {
  const rows = await insertNewGrants(
    transaction,
    input.grants.map(({ toolId, subject }) => ({
      id: createUuidV7(),
      serverId: input.serverId,
      toolId,
      access: "tools",
      subjectType: subject.type,
      subjectId: subject.id,
      includeSubteams: subject.type === "team" && subject.includeSubteams === true,
      grantedByType: input.actor.type,
      grantedById: input.actor.id,
    })),
  );
  const outbox = outboxTransactionOf(transaction);
  for (const row of rows) {
    const emitted = await gatewayOutbox.emitEvent(outbox, {
      type: "mcp-gateway.permission.granted",
      actor: input.actor,
      data: grantEventDataOf(row),
    });
    if (!emitted.isOk) return emitted;
  }
  return ok(await queueGrantWrites(outbox, rows));
}
