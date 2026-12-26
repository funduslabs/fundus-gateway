/**
 * The reasons the gateway itself gives for opening or withdrawing an approval
 * request, with their key in `pages.approvals.fixedReason`. The API answers
 * them in English (`APPROVAL_REASONS` of service-mcp-gateway).
 */
export const FIXED_REASONS: Readonly<Record<string, string>> = {
  "The server was registered.": "serverRegistered",
  "The server was removed.": "serverRemoved",
  "The server lists a new tool.": "toolAdded",
  "The server no longer lists the tool.": "toolRemoved",
  "The tool's definition changed.": "definitionChanged",
  "The tool's definition changed again.": "definitionChangedAgain",
};
