import { attempt, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IPollingWorker } from "@fundusstack/server-sdk/events";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IApplicationContext } from "../../../interfaces/IApplicationContext.ts";
import { withSecretBindingSweeperTransaction } from "../../../repositories/withSecretBindingSweeperTransaction.ts";
import { startTracedPollingWorker } from "../../../services/startTracedPollingWorker.ts";
import { findGatewayTenants } from "../repositories/findGatewayTenants.ts";

/** The Valkey key whose holder runs the sweep of the current interval. */
const SWEEP_KEY = "secret-binding-sweep";

/**
 * Starts the sweeper of secret bindings: once per
 * `durations.secretBindingSweep`, on one replica, it ends in every tenant
 * the bindings of secrets no server references any more
 * (`secretBinder.settleAll`), which a crash between binding and saving, or
 * a platform that could not be reached afterwards, left behind. Such a
 * binding would keep its secret from being deleted. A tenant that fails,
 * for example one the gateway is disabled for, waits for the next sweep.
 *
 * @param context - The application's context, with the interval, the binder and the Valkey connection.
 * @returns The running worker, which the caller stops on shutdown.
 */
export function startSecretBindingSweeper(context: IApplicationContext): IPollingWorker {
  const intervalMs = context.config.durations.secretBindingSweep;
  return startTracedPollingWorker(context, {
    spanName: "fundus.mcp-gateway.secret_binding_sweep.round",
    runRound: async (round) => ((await takesSweep(round, intervalMs)) ? sweep(round) : ok("idle")),
    intervalMs,
    failureMessage: "secret binding sweep failed",
    name: "secret-binding-sweeper",
  });
}

/** Whether this replica runs the sweep of the current interval; none does while Valkey is down. */
async function takesSweep(context: IApplicationContext, intervalMs: number): Promise<boolean> {
  // A little shorter than the interval, so the next round of the same replica finds it gone.
  const heldMs = Math.max(1, Math.floor(intervalMs * 0.9));
  const taken = await attempt(() => context.valkey.set(SWEEP_KEY, "1", "PX", heldMs, "NX"));
  return taken.isOk && taken.value === "OK";
}

/** Settles the bindings of every tenant with a gateway, one after the other. */
async function sweep(context: IApplicationContext): Promise<IResult<"idle", IRequestError>> {
  const tenants = await withSecretBindingSweeperTransaction(context, async (database) =>
    ok(await findGatewayTenants(database)),
  );
  if (!tenants.isOk) return tenants;
  for (const tenantId of tenants.value) {
    const settled = await context.secretBinder.settleAll({ tenantId });
    if (!settled.isOk) {
      context.logger.info("secret bindings not settled", { tenantId, reason: settled.error.code });
    }
  }
  return ok("idle");
}
