/**
 * Drops the body of an answer that is not read, which ends its request.
 *
 * @param response - The answer whose body is dropped.
 */
export function discardBody(response: Response): void {
  void response.body?.cancel().catch(() => undefined);
}
