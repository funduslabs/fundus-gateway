import type { ReadinessCheck } from "@funduslabs/server";
import type { ApplicationContext } from "../interfaces/ApplicationContext.ts";
import { withTimeout } from "./withTimeout.ts";

/** Readiness of Valkey: it answers `PING`. */
export function createValkeyReadinessCheck(
  context: Pick<ApplicationContext, "valkey" | "config">,
): ReadinessCheck {
  return {
    name: "valkey:connection",
    check: async () => {
      await withTimeout(context.valkey.ping(), context.config.durations.readinessTimeout);
    },
  };
}
