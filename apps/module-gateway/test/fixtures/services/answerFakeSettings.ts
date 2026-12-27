import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { fakeBump } from "./fakeBump.ts";
import { fakeDocument } from "./fakeDocument.ts";
import { fakeEtagOf } from "./fakeEtagOf.ts";
import { fakeFailure } from "./fakeFailure.ts";
import { fakeNextId } from "./fakeNextId.ts";
import { fakeNow as now } from "./fakeNow.ts";
import { fakeSession } from "./fakeSession.ts";

/** The key of the settings' version. */
const KEY = "settings";

/** The settings with their `ETag`, and what else the document says. */
function settingsAnswer(state: IFakeGatewayState, rest: Record<string, unknown> = {}): Response {
  const { isSecondApproverRequired } = state;
  return fakeDocument(
    { data: { type: "settings", id: "ten_A1", attributes: { isSecondApproverRequired } }, ...rest },
    200,
    { etag: fakeEtagOf(state, KEY) },
  );
}

/**
 * The answers of `/v1/settings`: read with how many people approve, and changed with a record of it.
 * @param state The fake gateway's state.
 * @param request The request.
 * @returns The answer.
 */
export async function answerFakeSettings(state: IFakeGatewayState, request: Request): Promise<Response> {
  if (request.method === "GET")
    return settingsAnswer(state, { meta: { serverApprovers: state.fixtures.settings.serverApprovers } });
  if (request.headers.get("if-match") !== fakeEtagOf(state, KEY))
    return fakeFailure(412, "precondition_failed");
  const { data } = (await request.json()) as {
    data: { attributes: { isSecondApproverRequired: boolean } };
  };
  const newValue = data.attributes.isSecondApproverRequired;
  state.settingChanges.unshift({
    id: fakeNextId(state, "sch"),
    setting: "isSecondApproverRequired",
    previousValue: state.isSecondApproverRequired,
    newValue,
    changedBy: fakeSession(state),
    changedAt: now(),
  });
  state.isSecondApproverRequired = newValue;
  fakeBump(state, KEY);
  return settingsAnswer(state);
}
