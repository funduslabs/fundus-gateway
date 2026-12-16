import {
  createOutboxDispatcher as createDispatcher,
  type OutboxDispatcher,
  platformEventTarget,
  platformRelationshipTarget,
} from "@funduslabs/events-server";
import { withOutboxDispatcherTransaction } from "../database/withOutboxDispatcherTransaction.ts";
import type { ApplicationContext } from "../interfaces/ApplicationContext.ts";
import { earlierPlatformEventOf } from "./earlierPlatformEventOf.ts";
import { executeStatement } from "./executeStatement.ts";
import { gatewayOutbox } from "./gatewayOutbox.ts";
import { platformTargetName } from "./platformTargetName.ts";
import { storeZedToken } from "./storeZedToken.ts";

/**
 * The dispatcher of the gateway's outbox: every statement in its own
 * transaction under the `outbox_dispatcher` policy; events go to the
 * platform (`POST /events`) in the form fundus-platform 0.2 accepts
 * (`earlierPlatformEventOf`), and relationship changes to its authorisation
 * API (`/authz/relationships`), both with the product credential of the
 * message's tenant; the ZedToken of a change is stored with its resource.
 * Settings from `outbox` of the configuration.
 */
export function createOutboxDispatcher(
  context: Omit<ApplicationContext, "outboxDispatcher">,
): OutboxDispatcher {
  const { config, platformCredentials: credentials } = context;
  const platformUrl = config.platform.url ?? config.platform.baseUrl;
  const platformEvents = platformEventTarget({ platformUrl, credentials });
  return createDispatcher({
    outbox: gatewayOutbox.definition,
    execute: (statement) =>
      withOutboxDispatcherTransaction(context, (database) => executeStatement(database, statement)),
    targets: {
      events: {
        [platformTargetName]: (delivery) =>
          platformEvents({ ...delivery, event: earlierPlatformEventOf(delivery.event) }),
      },
      relationships: platformRelationshipTarget({
        platformUrl,
        credentials,
        onZedToken: (written) => storeZedToken(context, written),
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
}
