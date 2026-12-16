import { fakeDocument } from "./fakeDocument.ts";

/**
 * A JSON:API error answer with one error object.
 * @param status The status.
 * @param code The error's code, also its detail.
 * @param pointer The JSON pointer of the field at fault.
 * @returns The answer.
 */
export function fakeFailure(status: number, code: string, pointer?: string): Response {
  return fakeDocument(
    { errors: [{ status: String(status), code, detail: code, ...(pointer ? { source: { pointer } } : {}) }] },
    status,
  );
}
