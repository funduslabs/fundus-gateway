import { z } from "zod";
import { timerDurationSchema } from "./timerDurationSchema.ts";

/** zod schema of `audit` of the gateway's section. */
export const auditConfigSchema = z.object({
  /**
   * The erasure journal of the pseudonymisation: a PostgreSQL database of its own, outside the backups of
   * `database`, with its own two roles like `database`. The gateway
   * creates the schema `mcp_gateway_journal` in it at start.
   */
  erasureJournal: z.object({
    /** Connection URL of the journal's application role: no owner of its table, no `BYPASSRLS`. */
    url: z.string().regex(/^postgres(?:ql)?:\/\/./u, "Must be a postgres:// URL."),
    /** Connection URL of the journal's migration role, which creates the schema and owns the table. */
    ownerUrl: z.string().regex(/^postgres(?:ql)?:\/\/./u, "Must be a postgres:// URL."),
  }),
  /**
   * The sweeper of the audit log: a record still `in_flight` longer than
   * `upstream.maxTimeout` plus `grace` lost its final write (a crash, a
   * failed commit); it is finalised as `unknown`.
   */
  sweeper: z
    .object({
      /** Pause of a replica's sweeper when nothing was stale. */
      poll: timerDurationSchema.prefault("30s"),
      /** How long after the longest possible upstream request a record counts as stale. */
      grace: timerDurationSchema.prefault("2m"),
      /** Records one replica finalises per round. */
      batchSize: z.int().positive().default(50),
    })
    .prefault({}),
  /** The four-eyes re-identification of a pseudonym. */
  reidentification: z
    .object({
      /** How long after its approval the requester can reveal the identity, once: 1 to 168 hours. */
      revealWindowHours: z.int().min(1).max(168).default(24),
      /** Pause of a replica's sweeper, which closes requests and approvals past their deadline. */
      sweepInterval: timerDurationSchema.prefault("1m"),
      /**
       * When the database was last restored from a backup, set by the
       * operator before the gateway serves again: every
       * re-identification requested before it is closed as `restored`,
       * and no approval given before it is revealed. Leave it set.
       */
      restoredAt: z.iso
        .datetime({ offset: true })
        .transform((value) => new Date(value))
        .optional(),
    })
    .prefault({}),
});
