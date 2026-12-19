/**
 * The methods that ask `gateway#admitted` in the same evaluation as the
 * permissions on their items (`evaluateForCaller`), so the call path costs
 * one request to the authorisation API; every other method
 * is admitted before its handler runs.
 */
export const methodsAdmittingInTheirEvaluation: readonly string[] = ["tools/list", "tools/call"];
