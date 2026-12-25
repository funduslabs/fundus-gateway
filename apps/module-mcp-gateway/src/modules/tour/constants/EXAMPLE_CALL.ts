/**
 * The call the tour makes from the browser: a read of the ticket that the
 * story of the example company turns around. The names are those of the
 * example data of a demo; where they are missing, the step says so.
 */
export const EXAMPLE_CALL = {
  /** The virtual server, by its URL name. */
  virtualServer: "customer-cases",
  /** The tool, by its exposed name. */
  tool: "tickets__get_ticket",
  /** Its arguments. */
  arguments: { ticketId: "T-2041" },
} as const;
