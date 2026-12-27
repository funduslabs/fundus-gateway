import { durationSchema } from "@fundusstack/server-sdk/config";
import { z } from "zod";
import { timerDurationSchema } from "./timerDurationSchema.ts";

/** zod schema of `durations` of the gateway's section, written like `5s`. */
export const durationsConfigSchema = z
  .object({
    /** How long one readiness check may take before it counts as failed. */
    readinessTimeout: durationSchema.prefault("2s"),
    /** How long the response to an `Idempotency-Key` is kept and replayed. */
    idempotencyRetention: durationSchema.prefault("24h"),
    /** How long a tenant's unwrapped data key is kept in memory; a rotated or removed key takes effect after it. */
    dataKeyCache: durationSchema.prefault("1m"),
    /**
     * How often the gateway ends bindings of platform secrets that no
     * server needs any more, which a failure or a crash left behind.
     */
    secretBindingSweep: timerDurationSchema.prefault("1h"),
    /** How often the platform events handled more than 30 days ago are forgotten. */
    lifecycleSweep: timerDurationSchema.prefault("1h"),
  })
  .prefault({});
