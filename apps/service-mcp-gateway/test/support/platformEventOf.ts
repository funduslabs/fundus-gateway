import { createId } from "@funduslabs/core";

/**
 * A platform event as the platform delivers it to products (`source`:
 * `fundus-platform`), with the platform's sweeper or an administrator as
 * its actor.
 */
export function platformEventOf(input: {
  readonly type: string;
  readonly tenantId: string;
  readonly data: Readonly<Record<string, unknown>>;
}): Record<string, unknown> {
  return {
    id: createId("evt"),
    type: input.type,
    source: "fundus-platform",
    tenantId: input.tenantId,
    actor: { type: "system", id: "license-sweeper" },
    occurredAt: new Date().toISOString(),
    data: input.data,
  };
}
