/**
 * How a resolved or stored credential is sent upstream:
 * `Authorization: Bearer <value>`, or the value as it is in a named header.
 */
export const credentialInjections = ["authorization_bearer", "header"] as const;
