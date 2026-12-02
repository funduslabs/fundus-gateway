import { setTimeout as delay } from "node:timers/promises";
import type { Sql } from "postgres";
import { settings } from "./settings.ts";

/** A relationship update as the gateway's outbox stores it (`@funduslabs/platform-sdk`). */
interface RelationshipUpdate {
  readonly operation: "touch" | "create" | "delete";
  readonly relationship: { readonly resource: string; readonly relation: string; readonly subject: string };
}

/** How long the gateway's relationship writes may take to be applied or refused. */
const TIMEOUT_MS = 120_000;

const OPERATIONS = { touch: "OPERATION_TOUCH", create: "OPERATION_CREATE", delete: "OPERATION_DELETE" };

/** `<type>:<id>` as SpiceDB's object reference. */
function objectOf(reference: string): { objectType: string; objectId: string } {
  const separator = reference.indexOf(":");
  return { objectType: reference.slice(0, separator), objectId: reference.slice(separator + 1) };
}

/** Applies updates to SpiceDB directly, through its HTTP API with the preshared key. */
async function writeToSpiceDb(updates: readonly RelationshipUpdate[]): Promise<void> {
  const response = await fetch(`${settings.spiceDb.url}/v1/relationships/write`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${settings.spiceDb.presharedKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      updates: updates.map(({ operation, relationship }) => {
        const [subject = "", optionalRelation = ""] = relationship.subject.split("#");
        return {
          operation: OPERATIONS[operation],
          relationship: {
            resource: objectOf(relationship.resource),
            relation: relationship.relation,
            subject: { object: objectOf(subject), optionalRelation },
          },
        };
      }),
    }),
  });
  if (!response.ok) throw new Error(`SpiceDB refused the write: ${response.status} ${await response.text()}`);
}

/** What the platform answers for a wildcard subject: its pattern of `SubjectRef` has no `*`. */
const WILDCARD_REFUSAL = "must match pattern";

/** Whether every update is one the platform refuses only for its wildcard subject (`<type>:*`). */
function onlyWildcards(updates: readonly RelationshipUpdate[] | undefined): boolean {
  return (
    updates !== undefined &&
    updates.some(({ relationship }) => relationship.subject.endsWith(":*")) &&
    updates.every(
      ({ operation, relationship }) =>
        operation in OPERATIONS &&
        relationship.resource.startsWith("mcp_gateway/") &&
        /^[a-z0-9_/]+:([A-Za-z0-9_|=+-]+|\*)(#[a-z0-9_]+)?$/u.test(relationship.subject),
    )
  );
}

/**
 * Works around the one defect between the gateway and the real platform
 * (ADR 0021 §6): the platform refuses the wildcard subjects
 * (`mcp_gateway/server#approved@user:*`) a server's approval writes, and
 * the refused message holds up the gateway's outbox. Until the platform
 * accepts them, the benchmark takes the oldest pending relationship change
 * of its one tenant when it is such a refusal (claimed with a lease and an
 * attempt, so the dispatcher leaves it and a stale dispatcher cannot finish
 * it), writes its changes to SpiceDB itself, as the platform would, and
 * marks it processed if the claim still holds; then waits until the gateway's outbox holds no
 * relationship change. Any other refusal fails the run. Only test setup:
 * the call path the benchmark measures is unchanged.
 */
export async function replayRefusedRelationships(database: Sql, tenantId: string): Promise<number> {
  const deadline = Date.now() + TIMEOUT_MS;
  let replayed = 0;
  for (;;) {
    const pending = await database<{ id: string; lastError: string | null }[]>`
      select id, last_error as "lastError" from mcp_gateway.outbox_message
      where tenant_id = ${tenantId} and status = 'pending' and payload->>'kind' <> 'event'
      order by position`;
    if (pending.length === 0) return replayed;
    // Only the tenant's oldest pending change, so no later write overtakes it; the claim
    // counts as an attempt, as the dispatcher's do, and the final update requires it.
    const [claimed] = await database<
      { id: string; attempts: number; lastError: string; payload: { updates?: RelationshipUpdate[] } }[]
    >`
      update mcp_gateway.outbox_message
      set locked_until = now() + interval '5 minutes', attempts = attempts + 1
      where (tenant_id, id) = (
          select tenant_id, id from mcp_gateway.outbox_message
          where tenant_id = ${tenantId} and status = 'pending' and payload->>'kind' <> 'event'
          order by position limit 1)
        and payload->>'kind' = 'relationshipWrite' and last_error is not null
        and (locked_until is null or locked_until < now())
      returning id, attempts, last_error as "lastError", payload`;
    if (claimed !== undefined) {
      if (!claimed.lastError.includes(WILDCARD_REFUSAL) || !onlyWildcards(claimed.payload.updates)) {
        throw new Error(
          `The platform refused a relationship change for another reason: ${claimed.lastError}`,
        );
      }
      await writeToSpiceDb(claimed.payload.updates ?? []);
      const done = await database`
        update mcp_gateway.outbox_message set status = 'processed', processed_at = now(), locked_until = null
        where tenant_id = ${tenantId} and id = ${claimed.id} and status = 'pending'
          and attempts = ${claimed.attempts}`;
      if (done.count !== 1) throw new Error(`The claim of outbox message ${claimed.id} was lost.`);
      replayed += 1;
      continue;
    }
    if (Date.now() > deadline) {
      throw new Error(`The gateway's outbox still holds relationship changes: ${JSON.stringify(pending)}`);
    }
    await delay(1000);
  }
}
