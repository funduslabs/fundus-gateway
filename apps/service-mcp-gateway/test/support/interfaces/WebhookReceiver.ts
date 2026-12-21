/** An event of the product that the platform delivered to a tenant's webhook endpoint. */
export interface DeliveredEvent {
  readonly id: string;
  /** The event type, `mcp-gateway.<resource>.<event>`. */
  readonly type: string;
  readonly tenantId: string;
  readonly actor: unknown;
  readonly occurredAt: string;
  readonly data: Readonly<Record<string, unknown>>;
}

/** The recording webhook endpoint of the real platform (`startWebhookReceiver`). */
export interface WebhookReceiver {
  /** Its URL on the run's network, which tenants subscribe. */
  readonly url: string;
  /** The events delivered for a tenant, oldest first. */
  readonly eventsOf: (tenantId: string) => Promise<readonly DeliveredEvent[]>;
  readonly stop: () => Promise<void>;
}
