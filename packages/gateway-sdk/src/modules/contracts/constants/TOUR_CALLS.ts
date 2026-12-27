/**
 * How a person made their own tool call in the guided tour: not yet, with an
 * MCP client of their own or from the console in the browser. Both count as
 * a first own tool call; the way is kept apart, because a connected client
 * says more.
 */
export const TOUR_CALLS = ["none", "client", "browser"] as const;
