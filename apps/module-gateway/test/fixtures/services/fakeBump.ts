import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";

/**
 * Counts up the version of the resource with the key `id`, which changes its `ETag`.
 * @param state The fake gateway's state.
 * @param id The resource's key.
 */
export function fakeBump(state: IFakeGatewayState, id: string): void {
  state.versions.set(id, (state.versions.get(id) ?? 1) + 1);
}
