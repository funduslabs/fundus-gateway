import { rejectedValueOf } from "./rejectedValueOf.ts";
import { err, type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import {
  createOutboxDispatcher as createDispatcher,
  type OutboxDispatcher,
  platformEventTarget,
  platformRelationshipTarget,
} from "@fundusstack/events-server";
import { withOutboxDispatcherTransaction } from "../repositories/withOutboxDispatcherTransaction.ts";
import type { IApplicationContext } from "../interfaces/IApplicationContext.ts";
import { executeStatement } from "../repositories/executeStatement.ts";
import { gatewayOutbox } from "./gatewayOutbox.ts";
import { PLATFORM_TARGET_NAME } from "../constants/PLATFORM_TARGET_NAME.ts";
import { storeZedToken } from "../repositories/storeZedToken.ts";
import { requestErrorOfStack } from "../errors/requestErrorOfStack.ts";

/**
 * The dispatcher of the gateway's outbox: every statement in its own
 * transaction under the `outbox_dispatcher` policy; events go to the
 * platform (`POST /events`) in the form fundus-platform 0.2 accepts
 * (`earlierPlatformEventOf`), and relationship changes to its authorisation
 * API (`/authz/relationships`), both with the gateway's service account
 * credential of the message's tenant; the ZedToken of a change is stored with its resource.
 * Settings from `outbox` of the configuration.
 *
 * @param context - The application context so far: configuration, platform, service credentials and logger.
 * @returns The dispatcher, or the error of its invalid settings.
 */
export function createOutboxDispatcher(
  context: Omit<IApplicationContext, "outboxDispatcher">,
): IResult<OutboxDispatcher, RequestError> {
  const { config, serviceCredentials: credentials } = context;
  // The targets take no internal address: `fetch` sends their requests there.
  const { platformUrl, fetch } = context.platform;
  const platformEvents = platformEventTarget({
    platformUrl,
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
      relationships: platformRelationshipTarget({
        platformUrl,
        credentials,
        ...(fetch === undefined ? {} : { fetch }),
        // The dispatcher's `onZedToken` rejects on a failure, so a failed store is thrown.
        onZedToken: async (written) => rejectedValueOf(await storeZedToken(context, written)),
      }),
    },
    logger: context.logger,
    batchSize: config.outbox.batchSize,
    maxAttempts: config.outbox.maxAttempts,
    leaseMs: config.outbox.lease,
    retryMs: config.outbox.retry,
    pollMs: config.outbox.poll,
    retentionMs: config.outbox.retention,
  });
  return dispatcher.isOk ? dispatcher : err(requestErrorOfStack(dispatcher.error));
}
