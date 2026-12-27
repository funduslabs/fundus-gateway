/**
 * The kinds whose ids are UUIDs, each with a hex digit of its own: the
 * gateway's own resources, and the users, teams and service accounts of the
 * platform, which the platform's SDK accepts only as UUIDs.
 */
const UUID_KINDS: Readonly<Record<string, string>> = {
  srv: "1",
  vsr: "2",
  tol: "3",
  pgr: "4",
  ksw: "5",
  mcn: "6",
  mca: "7",
  aud: "8",
  apv: "9",
  rid: "a",
  usr: "b",
  tea: "c",
  sac: "d",
};

/**
 * An id from a kind and a number. A resource of the gateway or of the
 * platform's directory gets a UUIDv7, unique per kind
 * (`fixtureId("srv", 1)` → `0193a000-0000-7001-8000-000000000001`); a
 * pseudonym (`psn`) the prefixed id the gateway issues (`psn_00…01`).
 * @param prefix The kind of the id.
 * @param number The number of the resource within its kind.
 * @returns The id.
 */
export function fixtureId(prefix: string, number: number): string {
  const kind = UUID_KINDS[prefix];
  if (kind === undefined) return `${prefix}_${String(number).padStart(26, "0")}`;
  return `0193a000-0000-700${kind}-8000-${number.toString(16).padStart(12, "0")}`;
}
