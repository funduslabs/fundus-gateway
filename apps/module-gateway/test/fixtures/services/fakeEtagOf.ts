import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";

/**
 * The `ETag` of the resource with the key `id`, from its version.
 * @param state The fake gateway's state.
 * @param id The resource's key.
 * @returns The `ETag`.
 */
export function fakeEtagOf(state: IFakeGatewayState, id: string): string {
  return `"${id}-${state.versions.get(id) ?? 1}"`;
}
