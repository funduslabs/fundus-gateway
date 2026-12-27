import { ok } from "@fundusstack/platform-sdk/core";
import type { IPollingWorker } from "@fundusstack/server-sdk/events";
import { withDefinitionCheckerTransaction } from "../../../repositories/withDefinitionCheckerTransaction.ts";
import type { IApplicationContext } from "../../../interfaces/IApplicationContext.ts";
import { errorFieldsOf } from "../../../services/errorFieldsOf.ts";
import { startTracedPollingWorker } from "../../../services/startTracedPollingWorker.ts";
import type { IPersonalCredentialHeadersOf } from "../../../interfaces/IPersonalCredentialHeadersOf.ts";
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
 *
 * @param context - The application, with the definition checker's configuration.
 * @param personalCredentialHeadersOf - Gives the registrant's connection for `oauth_per_person`; without it, none.
 * @returns The started polling worker of the definition checks.
 */
export function startDefinitionChecks(
  context: IApplicationContext,
  personalCredentialHeadersOf?: IPersonalCredentialHeadersOf,
): IPollingWorker {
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
