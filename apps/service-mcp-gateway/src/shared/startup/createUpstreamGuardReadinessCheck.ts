import { ok } from "@fundusstack/core";
import type { ReadinessCheck } from "@fundusstack/server";
import type { ApplicationContext } from "../interfaces/ApplicationContext.ts";
import { readinessCheckOf } from "./readinessCheckOf.ts";

/**
 * Readiness of the upstream address guard: every protected host (the
 * database, Valkey, the platform, the transit server, `upstream.protectedHosts`)
 * has been resolved once, so the gateway can tell an upstream server from
 * its own infrastructure. Until then an upstream call fails with `503`
 * `upstream_guard_unavailable`, so the pod is not ready; a protected host
 * that never resolves keeps it so. The guard waits for the first
 * resolution up to `durations.readinessTimeout`.
 */
export function createUpstreamGuardReadinessCheck(
  context: Pick<ApplicationContext, "upstreamGuard" | "config">,
): ReadinessCheck {
  return readinessCheckOf("upstream:protected-hosts", async () => {
    const guard = await context.upstreamGuard.current(
      AbortSignal.timeout(context.config.durations.readinessTimeout),
    );
    return guard.isOk ? ok(undefined) : guard;
  });
}
