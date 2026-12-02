import { schemaTypes } from "@funduslabs/mcp-gateway-contracts";
import { callerPlatformClientOf } from "../../../shared/clients/platform/callerPlatformClientOf.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { maxChecksPerEvaluation } from "../mcpConstants.ts";

/**
 * The tools among `toolIds` the caller may use (`tool#admit`, ADR 0001
 * §3), asked of SpiceDB through the platform's authorisation API with the
 * caller's own token, fully consistent and never cached (ADR 0002 §4.1).
 * A virtual server holds at most 500 tools, so this is one evaluation for
 * most lists; larger ones run one after another.
 */
export async function admittedToolsOf(
  context: RequestContext,
  toolIds: readonly string[],
): Promise<ReadonlySet<string>> {
  const admitted = new Set<string>();
  const authz = callerPlatformClientOf(context).authz;
  for (let start = 0; start < toolIds.length; start += maxChecksPerEvaluation) {
    const chunk = toolIds.slice(start, start + maxChecksPerEvaluation);
    const results = await authz.evaluate({
      checks: chunk.map((toolId) => ({ resource: `${schemaTypes.tool}:${toolId}`, permission: "admit" })),
      consistency: { kind: "full" },
    });
    for (const [index, toolId] of chunk.entries()) if (results[index] === true) admitted.add(toolId);
  }
  return admitted;
}
