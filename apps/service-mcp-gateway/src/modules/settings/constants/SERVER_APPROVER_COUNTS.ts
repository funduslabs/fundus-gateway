/**
 * How many people may approve servers, as far as the settings page needs it: with `one`, their own servers wait for
 * good while a second person is asked for. `unknown`: the caller may not read the platform's directory, or it is too
 * large to check.
 */
export const SERVER_APPROVER_COUNTS = ["none", "one", "several", "unknown"] as const;
