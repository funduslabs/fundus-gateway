import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { fakeDocument } from "./fakeDocument.ts";
import { fakeEtagOf } from "./fakeEtagOf.ts";
import { fakeResource } from "./fakeResource.ts";

/**
 * A resource document with the resource's `ETag`.
 * @param state The fake gateway's state.
 * @param type The resource's type.
 * @param item The resource.
 * @param status The status, `200` by default.
 * @returns The answer.
 */
export function fakeVersioned(
  state: IFakeGatewayState,
  type: string,
  item: { readonly id: string },
  status = 200,
): Response {
  return fakeDocument({ data: fakeResource(type, item) }, status, { etag: fakeEtagOf(state, item.id) });
}
