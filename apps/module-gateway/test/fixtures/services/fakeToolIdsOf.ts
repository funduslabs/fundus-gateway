/**
 * The tool ids a create or update document selects.
 * @param attributes The document's attributes.
 * @returns The tool ids, or `undefined` when it selects none.
 */
export function fakeToolIdsOf(attributes: Record<string, unknown>): string[] | undefined {
  const tools = attributes["tools"] as { toolId: string }[] | undefined;
  return tools?.map((selection) => selection.toolId);
}
