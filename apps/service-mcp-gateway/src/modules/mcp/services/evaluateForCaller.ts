import { schemaTypes } from "@funduslabs/mcp-gateway-contracts";
import { isCallerStopped } from "../../kill_switches/index.ts";
import { callerPlatformClientOf } from "../../../shared/clients/platform/callerPlatformClientOf.ts";
import type { McpRequestContext } from "../interfaces/McpRequestContext.ts";
import { maxChecksPerEvaluation } from "../mcpConstants.ts";
import { measureAuthorization } from "./measureAuthorization.ts";

/**
 * Evaluates `checks` for the caller together with `gateway#admitted` (ADR
 * 0001 §3), in one `POST /authz/evaluations` with the caller's own token,
 * fully consistent and never cached (ADR 0001 §8, ADR 0002 §4.1), so a
 * revoked grant or a kill switch counts on the next request. More than
 * `maxChecksPerEvaluation - 1` checks run as further evaluations, one
 * after another, each asking `gateway#admitted` again, so a stop that
 * one of them sees discards every answer, and so does a person kill switch
 * PostgreSQL holds and SpiceDB may not have applied yet (`isCallerStopped`,
 * asked at the same time as the first evaluation). `results` holds one answer per
 * check, in order, and is empty when the caller is not admitted. Each
 * evaluation is timed (`measureAuthorization`).
 */
export async function evaluateForCaller(
  context: McpRequestContext,
  checks: readonly { readonly resource: string; readonly permission: string }[],
): Promise<{ readonly admitted: boolean; readonly results: readonly boolean[] }> {
  const authz = callerPlatformClientOf(context).authz;
  const evaluate = (batch: readonly { readonly resource: string; readonly permission: string }[]) =>
    measureAuthorization(context.telemetry, context.message.method, () =>
      authz.evaluate({ checks: batch, consistency: { kind: "full" } }),
    );
  const admission = { resource: `${schemaTypes.gateway}:${context.caller.tenantId}`, permission: "admitted" };
  const perEvaluation = maxChecksPerEvaluation - 1;
  const results: boolean[] = [];
  const stopped = isCallerStopped(context);
  // Awaited below; a failed evaluation must not leave its rejection unhandled.
  stopped.catch(() => undefined);
  let start = 0;
  do {
    const [admitted, ...answers] = await evaluate([admission, ...checks.slice(start, start + perEvaluation)]);
    if (admitted !== true || (start === 0 && (await stopped))) return { admitted: false, results: [] };
    results.push(...answers.map((answer) => answer === true));
    start += perEvaluation;
  } while (start < checks.length);
  return { admitted: true, results };
}
