import { ok } from "@fundusstack/core";
import type { PollingWorker } from "@fundusstack/events-server";
import { withDefinitionCheckerTransaction } from "../../../shared/database/withDefinitionCheckerTransaction.ts";
import type { ApplicationContext } from "../../../shared/interfaces/ApplicationContext.ts";
import { errorFieldsOf } from "../../../shared/telemetry/errorFieldsOf.ts";
import { startTracedPollingWorker } from "../../../shared/telemetry/startTracedPollingWorker.ts";
import type { PersonalCredentialHeadersOf } from "../interfaces/PersonalCredentialHeadersOf.ts";
import { claimDueDefinitionChecks } from "../repositories/claimDueDefinitionChecks.ts";
import { checkServerDefinitions } from "./checkServerDefinitions.ts";

/**
 * Starts this replica's definition checker: every
 * `definitionChecks.poll` it claims due checks of every tenant, up to
 * `definitionChecks.batchSize` under a lease of `definitionChecks.lease`,
 * and runs them side by side; a full batch is followed by the next at once.
 * Every round runs in a span of its own. A check that fails is logged and
 * scheduled again; the replica holding a lease that expires leaves the
 * check to another. `personalCredentialHeadersOf` gives the registrant's
 * connection for `oauth_per_person` servers.
 */
export function startDefinitionChecks(
  context: ApplicationContext,
  personalCredentialHeadersOf?: PersonalCredentialHeadersOf,
): PollingWorker {
  const { batchSize, lease } = context.config.definitionChecks;
  return startTracedPollingWorker(context, {
    spanName: "fundus.mcp-gateway.definition_checks.round",
    runRound: async (round) => {
      const read = await withDefinitionCheckerTransaction(round, async (database) =>
        ok(await claimDueDefinitionChecks(database, { limit: batchSize, leaseMs: lease })),
      );
      if (!read.isOk) return read;
      const claimed = read.value;
      const results = await Promise.allSettled(
        claimed.map((claim) => checkServerDefinitions(round, claim, personalCredentialHeadersOf)),
      );
      for (const result of results) {
        const failure =
          result.status === "rejected"
            ? result.reason
            : result.value.isOk
              ? undefined
              : (result.value.error.cause ?? result.value.error);
        if (failure !== undefined) round.logger.warn("definition check failed", errorFieldsOf(failure));
      }
      return ok(claimed.length === batchSize ? "more" : "idle");
    },
    intervalMs: context.config.definitionChecks.poll,
    failureMessage: "definition checks failed",
    name: "definition-checks",
  });
}
