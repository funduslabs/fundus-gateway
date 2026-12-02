/**
 * Prefixes for `createId` of `@funduslabs/core`, one per kind of record the
 * gateway stores: `createId(idPrefixes.server)` → `srv_01…`. They differ
 * from the prefixes the platform and the stack packages use, so an id shows
 * which product created it.
 */
export const idPrefixes = {
  server: "srv",
  virtualServer: "vsr",
  tool: "tol",
  prompt: "prm",
  permission: "pgr",
  killSwitch: "ksw",
  connection: "mcn",
  connectionAuthorization: "mca",
  auditRecord: "aud",
  approval: "apv",
  reidentificationRequest: "rid",
} as const;
