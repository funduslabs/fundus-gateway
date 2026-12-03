import { type PollingWorker, startPollingWorker } from "@funduslabs/events-server";
import { withDefinitionCheckerTransaction } from "../../../shared/database/withDefinitionCheckerTransaction.ts";
import type { ApplicationContext } from "../../../shared/interfaces/ApplicationContext.ts";
import type { PersonalCredentialHeadersOf } from "../interfaces/PersonalCredentialHeadersOf.ts";
import { claimDueDefinitionChecks } from "../repositories/claimDueDefinitionChecks.ts";
import { checkServerDefinitions } from "./checkServerDefinitions.ts";

/**
 * Starts this replica's definition checker (ADR 0013 §4): every
 * `definitionChecks.poll` it claims due checks of every tenant, up to
 * `definitionChecks.batchSize` under a lease of `definitionChecks.lease`,
 * and runs them side by side; a full batch is followed by the next at once.
 * A check that fails is logged and scheduled again; the replica holding a
 * lease that expires leaves the check to another. `personalCredentialHeadersOf`
 * gives the registrant's connection for `oauth_per_person` servers (ADR 0025 §9).
 */
export function startDefinitionChecks(
  context: ApplicationContext,
  personalCredentialHeadersOf?: PersonalCredentialHeadersOf,
): PollingWorker {
  const { batchSize, lease } = context.config.definitionChecks;
  return startPollingWorker({
    runRound: async () => {
      const claimed = await withDefinitionCheckerTransaction(context, (database) =>
        claimDueDefinitionChecks(database, { limit: batchSize, leaseMs: lease }),
      );
      const results = await Promise.allSettled(
        claimed.map((claim) => checkServerDefinitions(context, claim, personalCredentialHeadersOf)),
      );
      for (const result of results) {
        if (result.status === "rejected") {
          context.logger.warn("definition check failed", {
            reason: result.reason instanceof Error ? result.reason.message : String(result.reason),
          });
        }
      }
      return claimed.length === batchSize ? "more" : "idle";
    },
    intervalMs: context.config.definitionChecks.poll,
    logger: context.logger,
    failureMessage: "definition checks failed",
  });
}
