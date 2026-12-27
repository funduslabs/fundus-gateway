import { z } from "zod";
import { timerDurationSchema } from "./timerDurationSchema.ts";

/** zod schema of `upstream` of the gateway's section. */
export const upstreamConfigSchema = z
  .object({
    /**
     * Allows `http` URLs of upstream servers, and of their authorisation
     * servers on loopback only; only `https` otherwise. For development
     * and tests: the way out still decides which addresses are reached.
     */
    isHttpAllowed: z.boolean().default(false),
    /** Renamed to `isHttpAllowed`. */
    allowHttp: z
      .never({ error: "gateway.upstream.allowHttp is renamed: set gateway.upstream.isHttpAllowed." })
      .optional(),
    /** Timeout of one upstream request, until its answer is complete. */
    timeout: timerDurationSchema.prefault("60s"),
    /** The longest timeout a server may be given. */
    maxTimeout: timerDurationSchema.prefault("60s"),
    /**
     * Deadline of the upstream part of a tool discovery (every page of
     * `tools/list`) when a server is registered or its URL changes. Keep it
     * a few seconds below the platform proxy's timeout, which also covers
     * the permission checks, the write and the relationship writes.
     */
    discoveryTimeout: timerDurationSchema.prefault("25s"),
    /** Most bytes of one upstream answer, decoded. */
    responseSizeLimit: z
      .int()
      .positive()
      .default(10 * 1024 * 1024),
    /** The largest response size limit a server may be given. */
    maxResponseSizeLimit: z
      .int()
      .positive()
      .default(10 * 1024 * 1024),
  })
  .prefault({})
  .refine((upstream) => upstream.timeout <= upstream.maxTimeout, {
    path: ["timeout"],
    message: "Must not exceed maxTimeout.",
  })
  .refine((upstream) => upstream.responseSizeLimit <= upstream.maxResponseSizeLimit, {
    path: ["responseSizeLimit"],
    message: "Must not exceed maxResponseSizeLimit.",
  });
