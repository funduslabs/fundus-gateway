import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { SCHEMA_TYPES } from "../../../constants/SCHEMA_TYPES.ts";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { callerPlatformClientOf } from "../../../services/callerPlatformClientOf.ts";
import type { IMcpRequestContext } from "../interfaces/IMcpRequestContext.ts";
import { MAX_CHECKS_PER_EVALUATION } from "../constants/MAX_CHECKS_PER_EVALUATION.ts";
import { measureAuthorization } from "./measureAuthorization.ts";
import { requestErrorOfStack } from "../../../errors/requestErrorOfStack.ts";

/**
 * Evaluates `checks` for the caller together with `gateway#admitted`, in one `POST /authz/evaluations` with the caller's own token,
 * fully consistent and never cached, so a
 * revoked grant or a kill switch counts on the next request. More than
 * `maxChecksPerEvaluation - 1` checks run as further evaluations, one
 * after another, each asking `gateway#admitted` again, so a stop that
 * one of them sees discards every answer. SpiceDB alone decides: a person
 * kill switch counts once its exclusion (`gateway#blocked`) is applied,
 * which its trigger waits for. `results` holds one answer per
 * check, in order, and is empty when the caller is not admitted. Each
 * evaluation is timed (`measureAuthorization`).
 *
 * @param context - The MCP request's context with the caller, telemetry and method.
 * @param checks - The resources and permissions to evaluate, as `<type>:<id>` and permission name.
 * @returns Whether the caller is admitted and one answer per check, or the error of a failed evaluation.
 */
export async function evaluateForCaller(
  context: IMcpRequestContext,
  checks: readonly { readonly resource: string; readonly permission: string }[],
): Promise<IResult<{ readonly isAdmitted: boolean; readonly results: readonly boolean[] }, IRequestError>> {
  const authz = callerPlatformClientOf(context).authz;
  const evaluate = (batch: readonly { readonly resource: string; readonly permission: string }[]) =>
    measureAuthorization(context.telemetry, context.message.method, async () => {
      const evaluated = await authz.evaluate({ checks: batch, consistency: { kind: "full" } });
      return evaluated.isOk ? evaluated : err(requestErrorOfStack(evaluated.error));
    });
  const admission = {
    resource: `${SCHEMA_TYPES.gateway}:${context.caller.tenantId}`,
    permission: "admitted",
  };
  const perEvaluation = MAX_CHECKS_PER_EVALUATION - 1;
  const results: boolean[] = [];
  let start = 0;
  do {
    const evaluated = await evaluate([admission, ...checks.slice(start, start + perEvaluation)]);
    if (!evaluated.isOk) return evaluated;
    const [admitted, ...answers] = evaluated.value;
    if (admitted !== true) return ok({ isAdmitted: false, results: [] });
    results.push(...answers.map((answer) => answer));
    start += perEvaluation;
  } while (start < checks.length);
  return ok({ isAdmitted: true, results });
}
