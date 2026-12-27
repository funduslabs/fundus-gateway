/**
 * Where a tool's definition stands: `pending_approval` until
 * a definition of it is approved (with its server's approval, or on its own
 * when it was added later), `approved` while the listed definition is the
 * pinned one, `changed` while a new definition waits for re-approval and
 * `rejected` when the approver refused the listed definition. Only an
 * `approved` tool is served.
 */
export const TOOL_STATUSES = ["pending_approval", "approved", "changed", "rejected"] as const;
