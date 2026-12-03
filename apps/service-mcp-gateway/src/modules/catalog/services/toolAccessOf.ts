import { schemaTypes } from "@funduslabs/mcp-gateway-contracts";
import { callerPlatformClientOf } from "../../../shared/clients/platform/callerPlatformClientOf.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { concurrentEvaluations, maxChecksPerEvaluation } from "../catalogConstants.ts";
import type { ToolAccess } from "../interfaces/ToolAccess.ts";

/** The access to one tool from its checks, refusals in the precedence of ADR 0002 §9. */
function accessOf(checks: {
  readonly admitted: boolean;
  readonly awaiting: boolean;
  readonly serving: boolean;
  readonly available: boolean;
  readonly admit: boolean;
}): ToolAccess {
  if (!checks.admitted) return { usable: false, reason: "stopped" };
  if (checks.awaiting) return { usable: false, reason: "awaiting_approval" };
  if (!checks.serving) return { usable: false, reason: "server_unavailable" };
  if (checks.admit) return { usable: true, reason: null };
  return { usable: false, reason: checks.available ? "permission_missing" : "unavailable" };
}

/**
 * Whether the caller can use each tool now (ADR 0014 §3), with the checks
 * of a `tools/call` (ADR 0001 §3): PostgreSQL first, so a tool whose
 * changed definition awaits approval is not usable whatever SpiceDB holds
 * yet (ADR 0013 §2), nor one of a server whose definitions were not checked
 * within two intervals (ADR 0002 §4.4); then SpiceDB through the platform's authorisation API
 * with the caller's own token, fully consistent and never cached:
 * `gateway#admitted`, and per tool `tool#available` and `tool#admit`, or
 * `tool#call` for a tool of a server not in observe mode in PostgreSQL, as a
 * call is decided (ADR 0026 §2). Many
 * tools take several evaluations of at most 500 checks.
 */
export async function toolAccessOf(
  context: RequestContext,
  tools: readonly {
    readonly toolId: string;
    readonly status: string;
    readonly serving: boolean;
    readonly serverObserved: boolean;
  }[],
): Promise<ReadonlyMap<string, ToolAccess>> {
  const access = new Map<string, ToolAccess>();
  const awaiting = new Set(tools.filter((tool) => tool.status !== "approved").map((tool) => tool.toolId));
  const stale = new Set(tools.filter((tool) => !tool.serving).map((tool) => tool.toolId));
  const observed = new Set(tools.filter((tool) => tool.serverObserved).map((tool) => tool.toolId));
  const toolIds = [...new Set(tools.map((tool) => tool.toolId))];
  if (toolIds.length === 0) return access;
  const gateway = `${schemaTypes.gateway}:${context.caller.tenantId}`;
  const perEvaluation = Math.floor((maxChecksPerEvaluation - 1) / 2);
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
          { resource: `${schemaTypes.tool}:${toolId}`, permission: "available" },
          { resource: `${schemaTypes.tool}:${toolId}`, permission: observed.has(toolId) ? "admit" : "call" },
        ]),
      ],
      consistency: { kind: "full" },
    });
  // A few evaluations at a time, so one large page does not flood the platform.
  const results: (readonly boolean[])[] = [];
  for (let start = 0; start < chunks.length; start += concurrentEvaluations) {
    results.push(...(await Promise.all(chunks.slice(start, start + concurrentEvaluations).map(evaluate))));
  }
  for (const [index, chunk] of chunks.entries()) {
    const [admitted, ...checks] = results[index] ?? [];
    for (const [position, toolId] of chunk.entries()) {
      access.set(
        toolId,
        accessOf({
          admitted: admitted === true,
          awaiting: awaiting.has(toolId),
          serving: !stale.has(toolId),
          available: checks[position * 2] === true,
          admit: checks[position * 2 + 1] === true,
        }),
      );
    }
  }
  return access;
}
