/**
 * The platform events after which a secret kept in memory may no longer be
 * used (`handleEvent` of the secret client of `@fundusstack/platform-sdk`).
 */
export const secretEventTypes: ReadonlySet<string> = new Set([
  "platform.secret.updated",
  "platform.secret.deleted",
  "platform.secret_binding.deleted",
  "platform.secret_source.updated",
  "platform.product.disabled",
  "platform.product.purge_due",
  "platform.tenant.purge_due",
]);
