import type {
  IApplyQueuedRelationshipsArgs,
  IOutboxDispatcher,
  IQueuedRelationshipsOutcome,
} from "@fundusstack/server-sdk/events";
import type { IApplicationContext } from "../interfaces/IApplicationContext.ts";
import type { IDatabaseContext } from "../interfaces/IDatabaseContext.ts";
import { expediteHeldRelationship } from "../repositories/expediteHeldRelationship.ts";
import { restoreHeldRelationship } from "../repositories/restoreHeldRelationship.ts";
import { errorFieldsOf } from "./errorFieldsOf.ts";

/**
 * `applyQueuedRelationships` of the dispatcher, which also delivers an older
 * change of the tenant that waits in backoff and holds up the given ones,
 * instead of leaving them all until its next retry. On a new installation
 * the platform enables the gateway before it has read its manifest, so it
 * refuses the relationship of the provisioned gateway (`invalid_request`,
 * SpiceDB has no `mcp_gateway/gateway` yet) until it reads the manifests
 * again, a minute later. The console's permissions come with the same
 * schema, so the first change a person makes finds the cause gone. The
 * changes keep their order; an older one that is refused again keeps its
 * attempts and its schedule.
 *
 * @param context - The configuration, the database and the logger.
 * @param dispatcher - The outbox dispatcher.
 * @param input - The tenant and the IDs of the outbox messages to apply.
 * @returns Whether the messages were applied; never rejects, like the dispatcher's own.
 */
export async function expediteQueuedRelationships(
  context: IDatabaseContext & Pick<IApplicationContext, "config" | "logger">,
  dispatcher: Pick<IOutboxDispatcher, "applyQueuedRelationships">,
  input: IApplyQueuedRelationshipsArgs,
): Promise<IQueuedRelationshipsOutcome> {
  const { tenantId, messageIds = [] } = input;
  const first = await dispatcher.applyQueuedRelationships(input);
  if (first.isApplied || messageIds.length === 0) return first;
  const { maxAttempts } = context.config.outbox;
  const expedited = await expediteHeldRelationship(context, { tenantId, messageIds, maxAttempts });
  if (!expedited.isOk) {
    context.logger.warn("held relationships not retried", errorFieldsOf(expedited.error));
    return first;
  }
  // Without a change made due, another request or replica may have delivered the older one since.
  const second = await dispatcher.applyQueuedRelationships(input);
  if (second.isApplied || expedited.value === undefined) return second;
  const restored = await restoreHeldRelationship(context, expedited.value);
  if (!restored.isOk) {
    context.logger.warn("retry of held relationships not restored", errorFieldsOf(restored.error));
  }
  return second;
}
