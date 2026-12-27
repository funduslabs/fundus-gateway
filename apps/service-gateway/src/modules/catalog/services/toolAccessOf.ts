import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { SCHEMA_TYPES } from "../../../constants/SCHEMA_TYPES.ts";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { callerPlatformClientOf } from "../../../services/callerPlatformClientOf.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { CONCURRENT_EVALUATIONS } from "../constants/CONCURRENT_EVALUATIONS.ts";
import { MAX_CHECKS_PER_EVALUATION } from "../constants/MAX_CHECKS_PER_EVALUATION.ts";
import type { IToolAccess } from "../interfaces/IToolAccess.ts";
import type { IToolAccessFacts } from "../interfaces/IToolAccessFacts.ts";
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
 * The IDs of the tools that match.
 *
 * @param tools - The tools.
 * @param predicate - What a tool must match.
 * @returns The IDs of the tools that match.
 */
function idsWhere(
  tools: readonly IToolAccessFacts[],
  predicate: (tool: IToolAccessFacts) => boolean,
): ReadonlySet<string> {
  return new Set(tools.filter(predicate).map((tool) => tool.toolId));
}

/**
 * Evaluates the checks of the chunks of tools with the caller's own token, fully consistent:
 * `gateway#admitted`, then per tool `tool#available` and `tool#admit` (observed) or `tool#call`.
 * A few evaluations at a time, so one large page does not flood the platform.
 *
 * @param context - The request's context with the caller and their token.
 * @param chunks - The tool IDs, in chunks of one evaluation each.
 * @param observed - The IDs of the tools of a server in observe mode.
 * @returns The results of each chunk's checks, in order, or the error of the first failed evaluation.
 */
async function evaluateChunks(
  context: IRequestContext,
  chunks: readonly (readonly string[])[],
  observed: ReadonlySet<string>,
): Promise<IResult<(readonly boolean[])[], IRequestError>> {
  const gateway = `${SCHEMA_TYPES.gateway}:${context.caller.tenantId}`;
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
  const results: (readonly boolean[])[] = [];
  for (let start = 0; start < chunks.length; start += CONCURRENT_EVALUATIONS) {
    const evaluated = await Promise.all(chunks.slice(start, start + CONCURRENT_EVALUATIONS).map(evaluate));
    const failed = evaluated.find((result) => !result.isOk);
    if (failed !== undefined && !failed.isOk) return err(requestErrorOfStack(failed.error));
    results.push(...evaluated.flatMap((result) => (result.isOk ? [result.value] : [])));
  }
  return ok(results);
}

/**
 * The access to each tool of the chunks from the results of its checks, without hidden tools.
 *
 * @param chunks - The tool IDs, in chunks of one evaluation each.
 * @param results - The results of each chunk's checks: `gateway#admitted` first, then two per tool.
 * @param flagsOf - What PostgreSQL holds of a tool: stopped, awaiting approval, serving.
 * @returns The access by tool ID, in the order of the chunks.
 */
function accessByToolOf(
  chunks: readonly (readonly string[])[],
  results: readonly (readonly boolean[])[],
  flagsOf: (toolId: string) => {
    readonly isStopped: boolean;
    readonly isAwaiting: boolean;
    readonly isServing: boolean;
  },
): Map<string, IToolAccess> {
  const entries = chunks.flatMap((chunk, index): [string, IToolAccess][] => {
    const [admitted, ...checks] = results[index] ?? [];
    return chunk.flatMap((toolId, position): [string, IToolAccess][] => {
      const toolAccess = accessOf({
        isAdmitted: admitted === true,
        ...flagsOf(toolId),
        isAvailable: checks[position * 2] === true,
        canAdmit: checks[position * 2 + 1] === true,
      });
      return toolAccess === undefined ? [] : [[toolId, toolAccess]];
    });
  });
  return new Map(entries);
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
  tools: readonly IToolAccessFacts[],
): Promise<IResult<ReadonlyMap<string, IToolAccess>, IRequestError>> {
  const toolIds = [...new Set(tools.map((tool) => tool.toolId))];
  if (toolIds.length === 0) return ok(new Map<string, IToolAccess>());
  const perEvaluation = Math.floor((MAX_CHECKS_PER_EVALUATION - 1) / 2);
  const chunks: string[][] = [];
  for (let start = 0; start < toolIds.length; start += perEvaluation) {
    chunks.push(toolIds.slice(start, start + perEvaluation));
  }
  const observed = idsWhere(tools, (tool) => tool.isServerObserved);
  const results = await evaluateChunks(context, chunks, observed);
  if (!results.isOk) return results;
  const awaiting = idsWhere(tools, (tool) => tool.status !== "approved");
  const stale = idsWhere(tools, (tool) => !tool.isServing);
  const stopped = idsWhere(tools, (tool) => tool.isStopped);
  return ok(
    accessByToolOf(chunks, results.value, (toolId) => ({
      isStopped: stopped.has(toolId),
      isAwaiting: awaiting.has(toolId),
      isServing: !stale.has(toolId),
    })),
  );
}
