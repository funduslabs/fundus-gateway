/** The methods whose item `Mcp-Name` repeats, and the parameter it mirrors. */
export const namedMethods: Readonly<Record<string, "name" | "uri">> = {
  "tools/call": "name",
  "prompts/get": "name",
  "resources/read": "uri",
};
