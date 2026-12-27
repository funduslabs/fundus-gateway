import { rejectedValueOf } from "./rejectedValueOf.ts";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import {
  createOutboxDispatcher as createDispatcher,
  type IOutboxDispatcher,
  platformEventTarget,
  platformRelationshipTarget,
} from "@fundusstack/server-sdk/events";
import { withOutboxDispatcherTransaction } from "../repositories/withOutboxDispatcherTransaction.ts";
import type { IApplicationContext } from "../interfaces/IApplicationContext.ts";
import { executeStatement } from "../repositories/executeStatement.ts";
import { expediteQueuedRelationships } from "./expediteQueuedRelationships.ts";
import { gatewayOutbox } from "./gatewayOutbox.ts";
import { platformDomainsOf } from "./platformDomainsOf.ts";
import { PLATFORM_TARGET_NAME } from "../constants/PLATFORM_TARGET_NAME.ts";
import { storeZedToken } from "../repositories/storeZedToken.ts";
import { requestErrorOfStack } from "../errors/requestErrorOfStack.ts";

/**
 * The target of relationship changes: the platform's authorisation API,
 * with the gateway's service account credential; the ZedToken of a change
 * is stored with its resource.
 *
 * @param context - The application context so far: platform, service credentials and database.
 * @returns The relationships target.
 */
function relationshipsTargetOf(context: Omit<IApplicationContext, "outboxDispatcher">) {
  const { fetch } = context.platform;
  return platformRelationshipTarget({
    ...platformDomainsOf(context.platform),
    credentials: context.serviceCredentials,
    ...(fetch === undefined ? {} : { fetch }),
    // The dispatcher's `onZedToken` rejects on a failure, so a failed store is thrown.
    onZedToken: async (written) => rejectedValueOf(await storeZedToken(context, written)),
  });
}

/**
 * The dispatcher of the gateway's outbox: every statement in its own
 * transaction under the `outbox_dispatcher` policy; events go to the
 * platform (`POST /events`) in the form fundus-platform 0.2 accepts
 * (`earlierPlatformEventOf`), and relationship changes to its authorisation
 * API (`/authz/relationships`), both with the gateway's service account
 * credential of the message's tenant; the ZedToken of a change is stored with its resource.
 * A change applied right after its commit does not wait for the backoff of
 * an older one (`expediteQueuedRelationships`). Settings from `outbox` of the configuration.
 *
 * @param context - The application context so far: configuration, platform, service credentials and logger.
 * @returns The dispatcher, or the error of its invalid settings.
 */
export function createOutboxDispatcher(
  context: Omit<IApplicationContext, "outboxDispatcher">,
): IResult<IOutboxDispatcher, IRequestError> {
  const { config, serviceCredentials: credentials } = context;
  // The targets take no internal address: `fetch` sends their requests there.
  const { fetch } = context.platform;
  const platformEvents = platformEventTarget({
    ...platformDomainsOf(context.platform),
    credentials,
    ...(fetch === undefined ? {} : { fetch }),
  });
  const dispatcher = createDispatcher({
    outbox: gatewayOutbox.definition,
    // The dispatcher's `execute` rejects on a failure, so a failed statement is thrown.
    execute: async (statement) =>
      rejectedValueOf(
        await withOutboxDispatcherTransaction(context, async (database) =>
          ok(await executeStatement(database, statement)),
        ),
      ),
    targets: {
      events: {
        [PLATFORM_TARGET_NAME]: platformEvents,
      },
      relationships: relationshipsTargetOf(context),
    },
    logger: context.logger,
    batchSize: config.outbox.batchSize,
    maxAttempts: config.outbox.maxAttempts,
    leaseMs: config.outbox.lease,
    retryMs: config.outbox.retry,
    pollMs: config.outbox.poll,
    retentionMs: config.outbox.retention,
  });
  if (!dispatcher.isOk) return err(requestErrorOfStack(dispatcher.error));
  return ok({
    ...dispatcher.value,
    applyQueuedRelationships: (input) => expediteQueuedRelationships(context, dispatcher.value, input),
  });
}
