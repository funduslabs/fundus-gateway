/**
 * A JSON:API answer.
 * @param body The document.
 * @param status The status, `200` by default.
 * @param headers Further headers.
 * @returns The answer.
 */
export function fakeDocument(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return Response.json(body, { status, headers: { "content-type": "application/vnd.api+json", ...headers } });
}
