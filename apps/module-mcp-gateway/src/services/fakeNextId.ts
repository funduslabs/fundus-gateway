import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { fixtureId } from "./fixtureId.ts";

/**
 * A new id of the kind `prefix`, after those of the fixtures.
 * @param state The fake gateway's state.
 * @param prefix The kind of the id.
 * @returns The id.
 */
export function fakeNextId(state: IFakeGatewayState, prefix: string): string {
  return fixtureId(prefix, (state.created += 1));
}
