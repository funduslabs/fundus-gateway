import type { HttpResponse } from "./interfaces/HttpResponse.ts";

/** The response's JSON body when its status is `status`; otherwise fails with what the response was. */
export function expectStatus<Body = Record<string, unknown>>(
  response: HttpResponse,
  status: number,
  what: string,
): Body {
  if (response.status !== status) {
    throw new Error(
      `${what} answered ${response.status} instead of ${status}: ${response.text.slice(0, 2000)}`,
    );
  }
  return (response.text === "" ? {} : JSON.parse(response.text)) as Body;
}
