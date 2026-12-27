import { randomFillSync } from "node:crypto";

/**
 * A UUIDv7 (RFC 9562), the id of every resource the gateway creates
 * (§ 8.7 (1)): 48 bits of the creation time in milliseconds, then the
 * version, 74 random bits and the variant, lowercase with hyphens. Ids of
 * different milliseconds sort by creation time. The same as `createUuidV7`
 * of `@fundusstack/platform-sdk/core` 0.2, which replaces it when the gateway moves to
 * that version.
 *
 * @param now - The creation time in milliseconds since the epoch; the current time by default.
 * @returns The UUID in its 36-character text form.
 */
export function createUuidV7(now: number = Date.now()): string {
  const bytes = randomFillSync(new Uint8Array(16));
  let time = now;
  for (let index = 5; index >= 0; index -= 1) {
    bytes[index] = time % 256;
    time = Math.floor(time / 256);
  }
  bytes[6] = 0x70 | ((bytes[6] ?? 0) & 0x0f);
  bytes[8] = 0x80 | ((bytes[8] ?? 0) & 0x3f);
  const hex = Buffer.from(bytes).toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
