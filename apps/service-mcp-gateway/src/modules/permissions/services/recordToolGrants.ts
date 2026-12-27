import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import type { IRecordToolGrantsArgs } from "../interfaces/IRecordToolGrantsArgs.ts";
import { grantEventDataOf } from "./grantEventDataOf.ts";
import { insertNewGrants } from "../repositories/insertNewGrants.ts";
import { queueGrantWrites } from "./queueGrantWrites.ts";
import { createUuidV7 } from "../../../services/createUuidV7.ts";

/**
 * Grants `call` on tools of one server inside the caller's tenant
 * transaction, for another module's confirmed action (the recommended
 * permissions of a template): stores each new grant, emits its
 * `mcp-gateway.permission.granted` and queues one relationship write for
 * them, so they are listed and revoked like every other grant. A grant
 * that exists already is left as it is. The caller has checked
 * `server#manage` and that every subject belongs to the tenant, and
 * applies the returned outbox message ids after the commit.
 *
 * @param transaction - The caller's tenant transaction.
 * @param input - The server, the granting actor, and each tool with the subject to grant `call` on it.
 * @returns The IDs of the queued outbox messages, or the error of an event that was not emitted.
 */
export async function recordToolGrants(
  transaction: ITenantTransaction,
  input: IRecordToolGrantsArgs,
): Promise<IResult<string[], IRequestError>> {
  const rows = await insertNewGrants(
    transaction,
    input.grants.map(({ toolId, subject }) => ({
      id: createUuidV7(),
      serverId: input.serverId,
      toolId,
      access: "tools",
      subjectType: subject.type,
      subjectId: subject.id,
      includeSubteams: subject.type === "team" && subject.shouldIncludeSubteams === true,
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
