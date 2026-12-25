/**
 * The one statement of the order in which the modules' lifecycle steps run
 * (`ModuleLifecycleSteps`); `orderLifecycleSteps` refuses the start when a
 * step named here is not registered, or a registered step is not named.
 *
 * - `tenantPurge`, by module: what refers to other rows goes before them;
 *   connections are revoked at their target before the grants go, the data
 *   keys go after what they encrypt, and the
 *   lifecycle's own rows last.
 * - `personErasure`, as `<module>/<step>`: the pseudonym's open
 *   re-identifications first, then the connections; every grant is locked
 *   before the first queued relationship change, whose outbox lock a
 *   revocation or release takes after its row too.
 */
export const LIFECYCLE_ORDER = {
  tenantPurge: [
    "reidentifications",
    "approvals",
    "audit",
    "connections",
    "permissions",
    "killSwitches",
    "virtualServers",
    "servers",
    "settings",
    "tours",
    "dataKeys",
    "gateway",
    "lifecycle",
  ],
  personErasure: [
    "reidentifications/closeReidentifications",
    "connections/revokeConnections",
    "permissions/lockGrants",
    "killSwitches/endKillSwitches",
    "permissions/revokeGrants",
    "tours/deleteTour",
  ],
} as const;
