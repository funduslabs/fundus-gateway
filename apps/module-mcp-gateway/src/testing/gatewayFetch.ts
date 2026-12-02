import type { CreateTestPlatformOptions } from "@funduslabs/module-sdk/testing";

/** The test platform's session, as `createTestPlatform` sets it up. */
const testSession = { tenantId: "ten_test", principalId: "usr_test" };

/**
 * A `fetch` handler of the test platform that answers like a gateway behind
 * the platform proxy: `GET /api/mcp-gateway/v1/me` for the test session,
 * `404` for anything else. With `status`, every request gets that status.
 */
export function gatewayFetch(status?: number): NonNullable<CreateTestPlatformOptions["fetch"]> {
  return (request) => {
    if (status !== undefined) return new Response(null, { status });
    const { pathname } = new URL(request.url);
    if (request.method !== "GET" || pathname !== "/api/mcp-gateway/v1/me")
      return new Response(null, { status: 404 });
    return Response.json({
      data: {
        type: "callers",
        id: testSession.principalId,
        attributes: { tenantId: testSession.tenantId, principalType: "user", actingClientId: null },
      },
    });
  };
}
