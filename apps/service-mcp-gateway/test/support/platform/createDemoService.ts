import { randomUUID, sign } from "node:crypto";
import type { IReceivedResponse } from "@fundusstack/testing-sdk/steps";
import type { PlatformStack } from "../interfaces/PlatformStack.ts";
import { sendOverTls } from "../http/sendOverTls.ts";
import { encodeJwtPart } from "../tokens/encodeJwtPart.ts";

/** The platform's API. */
const API = "/api/platform/v1";

/** `client_assertion_type` of RFC 7523. */
const ASSERTION_TYPE = "urn:ietf:params:oauth:client-assertion-type:jwt-bearer";

/** An invented person of a demo that is being filled. */
export interface DemoPerson {
  readonly id: string;
  readonly tenantId: string;
}

/** A demo as the platform answers it. */
export interface DemoResource {
  readonly id: string;
  readonly attributes: { readonly host: string; readonly handOverAllowedAt?: string };
  readonly relationships: { readonly exampleOwner?: { readonly data: { readonly id: string } } };
}

/** The service for demos of the real platform of a run (`platform.demos.service`). */
export interface DemoService {
  /** Creates a demo that is being filled, with an invented owner. */
  readonly create: (slug: string) => Promise<DemoResource>;
  readonly read: (tenantId: string) => Promise<DemoResource>;
  /** Changes a demo with its current `ETag`, such as its phase. */
  readonly change: (tenantId: string, attributes: Readonly<Record<string, unknown>>) => Promise<DemoResource>;
  /** A JWT in the name of an invented person, for the platform or the product `mcp-gateway`. */
  readonly tokenOf: (person: DemoPerson, audience: "platform" | "mcp-gateway") => Promise<string>;
}

/** Two weeks from now, the end date of the demos of the scenarios. */
export function inTwoWeeks(): string {
  return new Date(Date.now() + 14 * 86_400_000).toISOString();
}

/**
 * The service that fills the demos of the real platform, as `service-demo` of Fundus Cloud does: at the platform's
 * internal address with a client certificate, authenticated with `private_key_jwt`, for the installation or in the
 * name of invented people.
 */
export function createDemoService(stack: PlatformStack): DemoService {
  const send = (
    method: string,
    path: string,
    call: { readonly headers: Readonly<Record<string, string>>; readonly body?: string },
  ): Promise<IReceivedResponse> => {
    const host = `platform:${stack.platformPort}`;
    const client = stack.tls.gateway;
    return sendOverTls({
      port: stack.platformPort,
      host,
      servername: "platform",
      client,
      method,
      path,
      ...call,
    });
  };
  const assertionOf = (person?: DemoPerson): string => {
    const now = Math.floor(Date.now() / 1000);
    const claims = {
      iss: "demo",
      sub: person?.id ?? "demo",
      ...(person === undefined ? {} : { tenantId: person.tenantId }),
      aud: `https://platform:${stack.platformPort}/`,
      jti: randomUUID(),
      iat: now,
      exp: now + 60,
    };
    const { privateKey, publicJwk } = stack.demoServiceKey;
    const signed = `${encodeJwtPart({ alg: "ES256", kid: publicJwk.kid })}.${encodeJwtPart(claims)}`;
    const key = { key: privateKey, dsaEncoding: "ieee-p1363" } as const;
    return `${signed}.${sign("sha256", Buffer.from(signed), key).toString("base64url")}`;
  };
  const requestToken = async (grant: Readonly<Record<string, string>>): Promise<string> => {
    const response = await send("POST", `${API}/auth/oauth/token`, {
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        ...grant,
        client_assertion_type: ASSERTION_TYPE,
        client_assertion: assertionOf(),
      }).toString(),
    });
    if (response.status !== 200)
      throw new Error(`The token endpoint answered ${response.status}: ${response.text}`);
    return (response.json as { access_token: string }).access_token;
  };
  const call = async (
    method: string,
    path: string,
    input: {
      readonly headers?: Readonly<Record<string, string>>;
      readonly document?: unknown;
      readonly status: number;
    },
  ): Promise<{ demo: DemoResource; etag: string }> => {
    const token = await requestToken({
      grant_type: "client_credentials",
      resource: "urn:fundus:installation",
      audience: "platform",
    });
    const response = await send(method, `${API}/demo-tenants${path}`, {
      headers: {
        authorization: `Bearer ${token}`,
        accept: "application/vnd.api+json",
        ...(input.document === undefined ? {} : { "content-type": "application/vnd.api+json" }),
        ...input.headers,
      },
      ...(input.document === undefined ? {} : { body: JSON.stringify(input.document) }),
    });
    if (response.status !== input.status)
      throw new Error(`${method} /demo-tenants${path} answered ${response.status}: ${response.text}`);
    return { demo: (response.json as { data: DemoResource }).data, etag: response.headers["etag"] ?? "*" };
  };
  return {
    create: async (slug) => {
      const exampleOwner = { email: `owner-${slug}@example.com`, displayName: "Ida Example" };
      const attributes = { name: slug, slug, expiresAt: inTwoWeeks(), exampleOwner };
      const document = { data: { type: "demo-tenants", attributes } };
      const created = await call("POST", "", { headers: { "idempotency-key": slug }, document, status: 201 });
      return created.demo;
    },
    read: async (tenantId) => (await call("GET", `/${tenantId}`, { status: 200 })).demo,
    change: async (tenantId, attributes) => {
      const { etag } = await call("GET", `/${tenantId}`, { status: 200 });
      const document = { data: { type: "demo-tenants", id: tenantId, attributes } };
      return (await call("PATCH", `/${tenantId}`, { headers: { "if-match": etag }, document, status: 200 }))
        .demo;
    },
    tokenOf: (person, audience) =>
      requestToken({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion: assertionOf(person),
        audience,
      }),
  };
}
