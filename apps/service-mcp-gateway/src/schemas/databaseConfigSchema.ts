import { z } from "zod";
import { timerDurationSchema } from "./timerDurationSchema.ts";

/** zod schema of `database` of the gateway's section. */
export const databaseConfigSchema = z.object({
  /** Connection URL of the application role: no owner of the tables, no `BYPASSRLS`. */
  url: z.string().regex(/^postgres(?:ql)?:\/\/./u, "Must be a postgres:// URL."),
  /**
   * Connection URL of the migration role, which may create the schema in
   * the database, owns its tables and migrates them at start; used for
   * nothing else.
   */
  ownerUrl: z.string().regex(/^postgres(?:ql)?:\/\/./u, "Must be a postgres:// URL."),
  /** Maximum number of connections of the application role. */
  poolSize: z.number().int().positive().default(10),
  /**
   * Connections for audit exports, apart from `poolSize`: each running
   * export holds one for its snapshot while the client downloads, so
   * exports neither wait on nor starve the pool of calls; further exports
   * wait for a free one.
   */
  exportPoolSize: z.number().int().positive().default(2),
  /**
   * How long a transaction may wait for a connection, written like `5s`;
   * after it the request fails with `database_unavailable`. Audit exports
   * wait for as long as it takes.
   */
  connectionTimeout: timerDurationSchema.prefault("10s"),
});
