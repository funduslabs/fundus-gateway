import type { ITour } from "@fundusstack/mcp-gateway-sdk";
import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { fakeAttributesOf } from "./fakeAttributesOf.ts";
import { fakeBump } from "./fakeBump.ts";
import { fakeDocument } from "./fakeDocument.ts";
import { fakeEtagOf } from "./fakeEtagOf.ts";
import { fakeFailure } from "./fakeFailure.ts";

/** The key of the tour's version. */
const KEY = "tour";

/**
 * The answers of `/v1/me/tour`: how far the session got, and where it stands from now on.
 * @param state The fake gateway's state.
 * @param request The request.
 * @returns The answer.
 */
export async function answerFakeTour(state: IFakeGatewayState, request: Request): Promise<Response> {
  if (request.method === "PATCH") {
    if (request.headers.get("if-match") !== fakeEtagOf(state, KEY))
      return fakeFailure(412, "precondition_failed");
    state.tour = (await fakeAttributesOf(request)) as unknown as Omit<ITour, "id">;
    fakeBump(state, KEY);
  }
  return fakeDocument({ data: { type: "tours", id: state.caller, attributes: state.tour } }, 200, {
    etag: fakeEtagOf(state, KEY),
  });
}
