import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { isPersonStopped } from "../repositories/isPersonStopped.ts";

/**
 * Whether a person kill switch stops the caller, from PostgreSQL (ADR 0021
 * §7): from the commit of its trigger, before SpiceDB applied it, until
 * SpiceDB confirmed its release. The MCP endpoint asks it next to
 * `gateway#admitted`, so a stop held up in the outbox, or a newer stop an
 * old deletion removed from SpiceDB, still refuses the person.
 */
export function isCallerStopped(context: RequestContext): Promise<boolean> {
  const { principal } = context.caller;
  return withTenantTransaction(context, (transaction) =>
    isPersonStopped(transaction, { type: principal.type, id: principal.id }),
  );
}
