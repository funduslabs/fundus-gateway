import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { fakeDocument } from "./fakeDocument.ts";
import { fakeFailure } from "./fakeFailure.ts";
import { fakeList } from "./fakeList.ts";
import { fakeResource } from "./fakeResource.ts";

/**
 * `GET /v1/templates` and `GET /v1/templates/{id}`: the catalog templates.
 * @param state The fake gateway's state.
 * @param rest The path below the collection.
 * @returns The answer.
 */
export function answerFakeTemplates(state: IFakeGatewayState, rest: string): Response {
  const { templates } = state.fixtures;
  if (rest === "") return fakeList("templates", templates);
  const template = templates.find((candidate) => `/${candidate.id}` === rest);
  return template === undefined
    ? fakeFailure(404, "not_found")
    : fakeDocument({ data: fakeResource("templates", template) });
}
