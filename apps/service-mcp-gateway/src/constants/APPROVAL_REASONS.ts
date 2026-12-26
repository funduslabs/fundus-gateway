/**
 * Why the gateway opens or withdraws an approval request by itself, as the
 * API answers it. The console shows each in the person's language
 * (`FIXED_REASONS` of the module mcp-gateway).
 */
export const APPROVAL_REASONS = {
  serverRegistered: "The server was registered.",
  serverRemoved: "The server was removed.",
  toolAdded: "The server lists a new tool.",
  toolRemoved: "The server no longer lists the tool.",
  definitionChanged: "The tool's definition changed.",
  definitionChangedAgain: "The tool's definition changed again.",
} as const;
