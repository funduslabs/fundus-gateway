import { ok } from "@fundusstack/platform-sdk/core";
import { definePlugin } from "nitro";
import { APPLICATION_CONTEXT_KEY } from "../constants/APPLICATION_CONTEXT_KEY.ts";
import { restoreApiPrefix } from "../services/restoreApiPrefix.ts";
import { isH3Event } from "../services/isH3Event.ts";
import { createApplicationContext } from "../services/createApplicationContext.ts";
import { moveConnectionsToDataKeys } from "../modules/connections/services/moveConnectionsToDataKeys.ts";
import { personalCredentialHeadersOf } from "../modules/connections/services/personalCredentialHeadersOf.ts";
import { stopArgumentValidators } from "../modules/mcp/services/stopArgumentValidators.ts";
import { startAuditSweeper } from "../modules/audit/services/startAuditSweeper.ts";
import { startReidentificationSweeper } from "../modules/reidentifications/services/startReidentificationSweeper.ts";
import { startLifecycleSweeper } from "../modules/lifecycle/services/startLifecycleSweeper.ts";
import { startSecretBindingSweeper } from "../modules/servers/services/startSecretBindingSweeper.ts";
import { startDefinitionChecks } from "../modules/servers/services/startDefinitionChecks.ts";
import { startApplication } from "../services/startApplication.ts";
import { zedTokenStores } from "../constants/zedTokenStores.ts";
import { orderLifecycleSteps } from "../services/orderLifecycleSteps.ts";
import type { ILifecycleOperations } from "../interfaces/ILifecycleOperations.ts";
import type { IApplicationContext } from "../interfaces/IApplicationContext.ts";
import type { IRunningApplication } from "../interfaces/IRunningApplication.ts";
import type { IStartTask } from "../interfaces/IStartTask.ts";
import type { IPollingWorker } from "@fundusstack/server-sdk/events";
import { dataKeyLifecycleSteps } from "../constants/dataKeyLifecycleSteps.ts";
import { approvalLifecycleSteps } from "../modules/approvals/constants/approvalLifecycleSteps.ts";
import { auditLifecycleSteps } from "../modules/audit/constants/auditLifecycleSteps.ts";
import { connectionLifecycleSteps } from "../modules/connections/constants/connectionLifecycleSteps.ts";
import { revokeConnectionsOfPerson } from "../modules/connections/services/revokeConnectionsOfPerson.ts";
import { gatewayLifecycleSteps } from "../modules/gateway/constants/gatewayLifecycleSteps.ts";
import { killSwitchLifecycleSteps } from "../modules/killSwitches/constants/killSwitchLifecycleSteps.ts";
import { lifecycleRowSteps } from "../modules/lifecycle/constants/lifecycleRowSteps.ts";
import { permissionLifecycleSteps } from "../modules/permissions/constants/permissionLifecycleSteps.ts";
import { reidentificationLifecycleSteps } from "../modules/reidentifications/constants/reidentificationLifecycleSteps.ts";
import { serverLifecycleSteps } from "../modules/servers/constants/serverLifecycleSteps.ts";
import { settingsLifecycleSteps } from "../modules/settings/constants/settingsLifecycleSteps.ts";
import { tourLifecycleSteps } from "../modules/tours/constants/tourLifecycleSteps.ts";
import { pauseDefinitionChecks } from "../modules/servers/repositories/pauseDefinitionChecks.ts";
import { provisionEnabledGateway } from "../modules/gateway/services/provisionEnabledGateway.ts";
import { virtualServerLifecycleSteps } from "../modules/virtualServers/constants/virtualServerLifecycleSteps.ts";
import type { IOverviewReads } from "../interfaces/IOverviewReads.ts";
import { countPendingApprovals } from "../modules/approvals/repositories/countPendingApprovals.ts";
import { countDenials } from "../modules/audit/repositories/countDenials.ts";
import { countUsage } from "../modules/audit/repositories/countUsage.ts";
import { canReadKillSwitches } from "../modules/killSwitches/services/canReadKillSwitches.ts";
import { countKillSwitchesInEffect } from "../modules/killSwitches/repositories/countKillSwitchesInEffect.ts";
import { findKillSwitchesInEffect } from "../modules/killSwitches/repositories/findKillSwitchesInEffect.ts";
import { canReidentify } from "../modules/reidentifications/services/canReidentify.ts";
import { countDecidableReidentifications } from "../modules/reidentifications/repositories/countDecidableReidentifications.ts";
import { canReadServers } from "../modules/servers/services/canReadServers.ts";
import { findBlockedServers } from "../modules/servers/repositories/findBlockedServers.ts";
import { findServerNames } from "../modules/servers/repositories/findServerNames.ts";
import { findToolNames } from "../modules/servers/repositories/findToolNames.ts";
import { canManageVirtualServers } from "../modules/virtualServers/services/canManageVirtualServers.ts";
import { findVirtualServerNames } from "../modules/virtualServers/repositories/findVirtualServerNames.ts";

/** What the overview module reads of the other modules. */
const overview: IOverviewReads = {
  canReadKillSwitches,
  canReadServers,
  canManageVirtualServers,
  canReidentify,
  countPendingApprovals,
  countDecidableReidentifications,
  countDenials,
  countUsage,
  countKillSwitchesInEffect,
  findKillSwitchesInEffect,
  findBlockedServers,
  findServerNames,
  findToolNames,
  findVirtualServerNames,
};

/**
 * What the lifecycle module runs of the other modules: each module's
 * registered steps in the order of `lifecycleOrder`, which refuses the
 * start when a module is missing here.
 */
function lifecycleOperations(): ILifecycleOperations {
  const ordered = orderLifecycleSteps({
    approvals: approvalLifecycleSteps,
    audit: auditLifecycleSteps,
    connections: connectionLifecycleSteps,
    dataKeys: dataKeyLifecycleSteps,
    gateway: gatewayLifecycleSteps,
    killSwitches: killSwitchLifecycleSteps,
    lifecycle: lifecycleRowSteps,
    permissions: permissionLifecycleSteps,
    reidentifications: reidentificationLifecycleSteps,
    servers: serverLifecycleSteps,
    settings: settingsLifecycleSteps,
    tours: tourLifecycleSteps,
    virtualServers: virtualServerLifecycleSteps,
  });
  if (!ordered.isOk) throw new Error(ordered.error.detail);
  return {
    ...ordered.value,
    revokeConnectionsOfPerson,
    pauseDefinitionChecks,
    provisionGateway: provisionEnabledGateway,
  };
}

/** The modules' background workers, started once the database is migrated. */
const WORKERS: readonly ((context: IApplicationContext) => IPollingWorker)[] = [
  (context) => startDefinitionChecks(context, personalCredentialHeadersOf),
  startAuditSweeper,
  startReidentificationSweeper,
  startSecretBindingSweeper,
  startLifecycleSweeper,
];

/** The modules' start tasks, each tried again until it succeeds. */
const START_TASKS: readonly IStartTask[] = [
  {
    name: "move connections to data keys",
    run: async (context) => {
      const moved = await moveConnectionsToDataKeys(context);
      if (!moved.isOk) return moved;
      if (moved.value > 0) context.logger.info("connections moved to data keys", { moved: moved.value });
      return ok(undefined);
    },
  },
];

/**
 * Stops the service: the upstream client and its address guard, the
 * argument validator's workers, the dispatcher and the workers, then the
 * database pools and the Valkey connection; flushes traces and metrics last.
 *
 * @param application - The application context.
 * @param running - What runs beside the HTTP server.
 * @returns Nothing once everything is stopped.
 */
async function stopService(
  application: IApplicationContext,
  running: readonly IRunningApplication[],
): Promise<void> {
  application.logger.info("service stopping");
  application.upstream.close();
  await stopArgumentValidators();
  try {
    await Promise.all(running.map((started) => started.stop()));
    await Promise.allSettled([
      application.database.$client.end({ timeout: 5 }),
      application.dataKeyDatabase.$client.end({ timeout: 5 }),
      application.exportDatabase.$client.end({ timeout: 5 }),
      application.erasureJournalDatabase.end({ timeout: 5 }),
      application.valkey.quit(),
      application.platform.close(),
      application.wayOut.close(),
    ]);
  } finally {
    await application.telemetry.shutdown();
  }
}

/**
 * The one Nitro plugin of the service: creates the application context at
 * start with the modules' ZedToken stores, lifecycle steps and overview reads, migrates the database and then
 * moves people's tokens to the data keys of their tenants and starts the outbox dispatcher, the definition checker, the audit sweeper, the re-identification sweeper and the sweeper of secret bindings in the background and follows the secret events of the other replicas, attaches the context to
 * every request event, gives a request the platform proxy forwarded
 * without `/api/mcp-gateway` its prefix back and, on shutdown, stops the dispatcher, the upstream
 * client and its address guard, the argument validator's workers, closes the database pools and the Valkey
 * connection and flushes traces and metrics last.
 */
export default definePlugin((nitroApp) => {
  const created = createApplicationContext({
    zedTokenStores,
    lifecycle: lifecycleOperations(),
    overview,
  });
  // The service cannot start with invalid configuration; Nitro reports the error and exits.
  if (!created.isOk) throw new Error(created.error.detail, { cause: created.error.cause });
  const application = created.value;
  const running = startApplication(application, WORKERS, START_TASKS);
  const secretEvents = application.secretEvents.start();
  application.logger.info("service started", { version: application.build.version });
  nitroApp.hooks.hook("request", (event) => {
    // Nitro passes the H3Event of the request, typed by its `HTTPEvent` interface.
    if (!isH3Event(event)) return;
    Object.assign(event.context, { [APPLICATION_CONTEXT_KEY]: application });
    restoreApiPrefix(event);
  });
  nitroApp.hooks.hook("close", () => stopService(application, [running, secretEvents]));
});
