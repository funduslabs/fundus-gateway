/**
 * The current time as the gateway writes it.
 * @returns The current time as an ISO string.
 */
export function fakeNow(): string {
  return new Date().toISOString();
}
