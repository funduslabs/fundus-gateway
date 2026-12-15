import type { StubTool } from "@fundusstack/mcp-gateway-upstream/testing";

/** Stub tools for a comma-separated list of names, each with a description and an object input schema. */
export function stubToolsOf(names: string, description?: string): StubTool[] {
  return names
    .split(",")
    .map((name) => name.trim())
    .filter((name) => name !== "")
    .map((name) => ({
      definition: { name, description: description ?? `The ${name} tool.`, inputSchema: { type: "object" } },
    }));
}
