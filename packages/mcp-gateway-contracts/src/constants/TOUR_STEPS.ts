/**
 * The guided tour through the console: its steps in order for each focus a
 * person can choose. The console shows them, the service accepts no other
 * step, and the events `mcp-gateway.tour.*` name them. A step's text is in
 * the console's translations (`tour.steps.<step>`).
 */
export const TOUR_STEPS = {
  /** What is used, what waits for a decision and what is stopped. */
  general: ["overview", "approvals", "stopped", "call", "proof"],
  /** How the gateway fits between AI assistants and systems. */
  architecture: ["servers", "approvals", "bundles", "access", "call", "proof"],
  /** Approve, block, stop and observe. */
  security: ["approvals", "blocked", "stopped", "observed", "call", "proof"],
  /** The audit log, its pseudonyms and who may lift them. */
  compliance: ["pseudonyms", "denied", "reidentifications", "call", "proof"],
} as const;
