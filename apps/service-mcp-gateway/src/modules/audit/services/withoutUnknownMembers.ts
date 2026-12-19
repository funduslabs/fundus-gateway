/**
 * Drops the members whose value is `null` or `undefined`; OCSF leaves unknown attributes out.
 *
 * @param value - The object of an OCSF event or of one of its attributes.
 * @returns A copy without its unknown members.
 */
export function withoutUnknownMembers(value: Readonly<Record<string, unknown>>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(value).filter(([, member]) => member !== null && member !== undefined),
  );
}
