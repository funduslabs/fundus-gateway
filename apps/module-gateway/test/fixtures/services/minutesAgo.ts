/**
 * A point in time `minutes` before the fixtures were loaded: the explorer shows the last day by default.
 * @param minutes How many minutes before now.
 * @returns The point in time as an ISO string.
 */
export function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * 60 * 1000).toISOString();
}
