/**
 * The notifications a client may send: MCP 2026-07-28 defines only
 * `notifications/cancelled`, which over Streamable HTTP has no effect
 * (closing the stream cancels); it is accepted with `202`.
 */
export const acceptedNotifications: readonly string[] = ["notifications/cancelled"];
