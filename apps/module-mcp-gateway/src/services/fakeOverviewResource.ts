/**
 * An overview of the test tenant: its id is the tenant's.
 * @param type The overview's type.
 * @param attributes The overview.
 * @returns The resource object.
 */
export function fakeOverviewResource<TOverview>(type: string, attributes: TOverview): unknown {
  return { type, id: "ten_test", attributes };
}
