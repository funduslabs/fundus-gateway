/**
 * What an event of the platform reports about the tenant: its `status`
 * (`platform.tenant.updated`), or whether the gateway is enabled for it
 * (`platform.product.enabled`, `.disabled`), with the event's `occurredAt`.
 */
export type ITenantStateChange =
  | { readonly kind: "tenant"; readonly status: string; readonly occurredAt: string }
  | { readonly kind: "product"; readonly isEnabled: boolean; readonly occurredAt: string };
