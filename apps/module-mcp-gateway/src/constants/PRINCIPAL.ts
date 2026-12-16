/** A pseudonym or a service account id of the platform, as the audit log names a caller. */
export const PRINCIPAL =
  /^(?:psn_[0-9A-Za-z]{1,64}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/u;
