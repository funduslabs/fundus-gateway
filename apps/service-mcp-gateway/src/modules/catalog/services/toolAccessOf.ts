import { err, type IResult, ok } from "@fundusstack/core";
import { SCHEMA_TYPES } from "@fundusstack/mcp-gateway-authz";
import type { RequestError } from "@fundusstack/server";
import { callerPlatformClientOf } from "../../../services/callerPlatformClientOf.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { CONCURRENT_EVALUATIONS } from "../constants/CONCURRENT_EVALUATIONS.ts";
import { MAX_CHECKS_PER_EVALUATION } from "../constants/MAX_CHECKS_PER_EVALUATION.ts";
import type { IToolAccess } from "../interfaces/IToolAccess.ts";
import { requestErrorOfStack } from "../../../errors/requestErrorOfStack.ts";

/**
 * The access to one tool from its checks, refusals in the precedence of
 * `catalogToolReasons`, or `undefined` when the tool is hidden (.docs/api.md rule
 * 6). Hidden is a tool SpiceDB does not admit the caller to that
 * PostgreSQL holds as stopped by a kill switch, whoever asks, a stopped
 * person included; and, for an admitted caller, a tool SpiceDB holds
 * unavailable (`tool#available`) that PostgreSQL does not explain as
 * awaiting approval. PostgreSQL never hides a tool SpiceDB admits.
 */
function accessOf(checks: {
  readonly isAdmitted: boolean;
  readonly isStopped: boolean;
  readonly isAwaiting: boolean;
  readonly isServing: boolean;
  readonly isAvailable: boolean;
  readonly canAdmit: boolean;
}): IToolAccess | undefined {
  if (!checks.canAdmit && checks.isStopped) return undefined;
  if (!checks.isAdmitted) return { isUsable: false, reason: "stopped" };
  if (checks.isAwaiting) return { isUsable: false, reason: "awaiting_approval" };
  if (!checks.isAvailable) return undefined;
  if (!checks.isServing) return { isUsable: false, reason: "server_unavailable" };
  if (checks.canAdmit) return { isUsable: true, reason: null };
  return { isUsable: false, reason: "permission_missing" };
}

/**
 * Whether the caller can use each tool now, with the checks
 * of a `tools/call`: PostgreSQL first, so a tool whose
 * changed definition awaits approval is not usable whatever SpiceDB holds
 * yet, nor one of a server whose definitions were not checked
 * within two intervals; then SpiceDB through the platform's authorisation API
 * with the caller's own token, fully consistent and never cached:
 * `gateway#admitted`, and per tool `tool#available` and `tool#admit`, or
 * `tool#call` for a tool of a server not in observe mode in PostgreSQL, as a
 * call is decided. A hidden tool (`accessOf`) has no entry,
 * and the catalog leaves it out. Many
 * tools take several evaluations of at most 500 checks.
 *
 * @param context - The request's context with the caller and their token.
 * @param tools - The tools with their status and whether their server serves, is observed and is stopped.
 * @returns The access by tool ID, without hidden tools, or the error of a failed evaluation.
 */
export async function toolAccessOf(
  context: IRequestContext,
  tools: readonly {
    readonly toolId: string;
    readonly status: string;
    readonly isServing: boolean;
    readonly isServerObserved: boolean;
    readonly isStopped: boolean;
  }[],
): Promise<IResult<ReadonlyMap<string, IToolAccess>, RequestError>> {
  const access = new Map<string, IToolAccess>();
  const awaiting = new Set(tools.filter((tool) => tool.status !== "approved").map((tool) => tool.toolId));
  const stale = new Set(tools.filter((tool) => !tool.isServing).map((tool) => tool.toolId));
  const observed = new Set(tools.filter((tool) => tool.isServerObserved).map((tool) => tool.toolId));
  const stopped = new Set(tools.filter((tool) => tool.isStopped).map((tool) => tool.toolId));
  const toolIds = [...new Set(tools.map((tool) => tool.toolId))];
  if (toolIds.length === 0) return ok(access);
  const gateway = `${SCHEMA_TYPES.gateway}:${context.caller.tenantId}`;
  const perEvaluation = Math.floor((MAX_CHECKS_PER_EVALUATION - 1) / 2);
  const chunks: string[][] = [];
  for (let start = 0; start < toolIds.length; start += perEvaluation) {
    chunks.push(toolIds.slice(start, start + perEvaluation));
  }
  const authz = callerPlatformClientOf(context).authz;
  const evaluate = (chunk: readonly string[]) =>
    authz.evaluate({
      checks: [
        { resource: gateway, permission: "admitted" },
        ...chunk.flatMap((toolId) => [
          { resource: `${SCHEMA_TYPES.tool}:${toolId}`, permission: "available" },
          {
            resource: `${SCHEMA_TYPES.tool}:${toolId}`,
            permission: observed.has(toolId) ? "admit" : "call",
          },
        ]),
      ],
      consistency: { kind: "full" },
    });
  // A few evaluations at a time, so one large page does not flood the platform.
  const results: (readonly boolean[])[] = [];
  for (let start = 0; start < chunks.length; start += CONCURRENT_EVALUATIONS) {
    const evaluated = await Promise.all(chunks.slice(start, start + CONCURRENT_EVALUATIONS).map(evaluate));
    for (const result of evaluated) {
      if (!result.isOk) return err(requestErrorOfStack(result.error));
      results.push(result.value);
    }
  }
  for (const [index, chunk] of chunks.entries()) {
    const [admitted, ...checks] = results[index] ?? [];
    for (const [position, toolId] of chunk.entries()) {
      const toolAccess = accessOf({
        isAdmitted: admitted === true,
        isStopped: stopped.has(toolId),
        isAwaiting: awaiting.has(toolId),
        isServing: !stale.has(toolId),
        isAvailable: checks[position * 2] === true,
        canAdmit: checks[position * 2 + 1] === true,
      });
      if (toolAccess !== undefined) access.set(toolId, toolAccess);
    }
  }
  return ok(access);
}
