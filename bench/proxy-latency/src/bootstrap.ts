import { createHmac } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { createPlatformClient, createProductCredentials } from "@funduslabs/platform-sdk";
import { settings } from "./settings.ts";

/** What the benchmark needs after the bootstrap. */
export interface Bootstrapped {
  readonly tenantId: string;
  readonly ownerId: string;
  /** The owner's personal access token, the credential of every benchmark call. */
  readonly token: string;
}

/** A client with its own cookie jar, like one browser. */
function createClient(): (
  path: string,
  init?: { method?: string; body?: unknown; bearer?: string; contentType?: string },
) => Promise<{ status: number; json: any }> {
  const cookies = new Map<string, string>();
  return async (path, init = {}) => {
    const headers: Record<string, string> = { accept: "application/vnd.api+json, application/json" };
    if (cookies.size > 0) headers.cookie = [...cookies].map(([name, value]) => `${name}=${value}`).join("; ");
    if (init.bearer !== undefined) headers.authorization = `Bearer ${init.bearer}`;
    if (init.body !== undefined) headers["content-type"] = init.contentType ?? "application/vnd.api+json";
    const response = await fetch(`${settings.platformUrl}${path}`, {
      method: init.method ?? (init.body === undefined ? "GET" : "POST"),
      headers,
      ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
    });
    for (const header of response.headers.getSetCookie()) {
      const [pair] = header.split(";");
      const index = pair!.indexOf("=");
      cookies.set(pair!.slice(0, index), pair!.slice(index + 1));
    }
    const text = await response.text();
    let json: unknown = undefined;
    try {
      json = text === "" ? undefined : JSON.parse(text);
    } catch {
      json = text;
    }
    return { status: response.status, json };
  };
}

async function expectStatus<T extends { status: number; json: any }>(
  call: Promise<T>,
  status: number,
  what: string,
): Promise<T> {
  const result = await call;
  if (result.status !== status)
    throw new Error(`${what}: expected ${status}, got ${result.status}: ${JSON.stringify(result.json)}`);
  return result;
}

/** Waits for a mail to `to` whose subject contains `subject` in Mailpit, returns its text and deletes it. */
async function readMail(to: string, subject: string): Promise<string> {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const search = (await (
      await fetch(`${settings.mailpit.apiUrl}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`)
    ).json()) as {
      messages: { ID: string; Subject: string }[];
    };
    const message = search.messages.find((candidate) => candidate.Subject.includes(subject));
    if (message !== undefined) {
      const full = (await (
        await fetch(`${settings.mailpit.apiUrl}/api/v1/message/${message.ID}`)
      ).json()) as { Text: string };
      await fetch(`${settings.mailpit.apiUrl}/api/v1/messages`, {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ IDs: [message.ID] }),
      });
      return full.Text;
    }
    await sleep(200);
  }
  throw new Error(`No mail "${subject}" to ${to}.`);
}

/** RFC 6238 code (SHA-1, 30 s, 6 digits) of a base32 secret. */
function totp(secret: string, at = Date.now()): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const char of secret.replace(/=+$/u, "").toUpperCase())
    bits += alphabet.indexOf(char).toString(2).padStart(5, "0");
  const key = Buffer.from(bits.match(/.{8}/gu)!.map((byte) => Number.parseInt(byte, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 30_000)));
  const hmac = createHmac("sha1", key).update(counter).digest();
  const offset = hmac[hmac.length - 1]! & 0x0f;
  const code = (hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return code.toString().padStart(6, "0");
}

/** A `touch` of one relationship. */
function touch(resource: string, relation: string, subject: string) {
  return { operation: "touch" as const, relationship: { resource, relation, subject } };
}

/** Signs the operator in: email code, then enrolling and using an authenticator app. */
async function signInOperator(client: ReturnType<typeof createClient>): Promise<void> {
  const started = await expectStatus(
    client("/api/platform/v1/auth/sign-ins", {
      body: {
        data: { type: "sign-ins", attributes: { email: settings.operatorEmail, principalType: "operator" } },
      },
    }),
    201,
    "start sign-in",
  );
  const id = started.json.data.id as string;
  const code = /code is (\d{6})/u.exec(await readMail(settings.operatorEmail, "Your sign-in code"))?.[1];
  const verified = await expectStatus(
    client(`/api/platform/v1/auth/sign-ins/${id}/verify-email-code`, {
      body: { data: { type: "sign-in-codes", attributes: { code } } },
    }),
    200,
    "verify email code",
  );
  if (verified.json.data.attributes.status === "completed") return;
  const enrolled = await expectStatus(
    client(`/api/platform/v1/auth/sign-ins/${id}/enroll-mfa`, {
      body: { data: { type: "mfa-factors", attributes: { name: "bench" } } },
    }),
    200,
    "enroll MFA",
  );
  const secret = new URL(enrolled.json.meta.secret as string).searchParams.get("secret")!;
  await expectStatus(
    client(`/api/platform/v1/auth/sign-ins/${id}/verify-mfa`, {
      body: { data: { type: "mfa-codes", attributes: { code: totp(secret) } } },
    }),
    200,
    "verify MFA",
  );
}

/**
 * Sets the installation up through the platform API, the way an operator,
 * the tenant's owner and the product do: the operator creates the tenant,
 * the owner accepts the invitation, creates a personal access token,
 * acquires the gateway and subscribes the webhook receiver to its events;
 * the gateway writes the relationships of one gateway, server and tool
 * approved for and granted to the owner (ADR 0001; see `manifest.ts` for
 * why not approved for `user:*`).
 */
export async function bootstrap(): Promise<Bootstrapped> {
  const operator = createClient();
  await signInOperator(operator);
  const tenant = await expectStatus(
    operator("/api/platform/v1/tenants", {
      body: {
        data: {
          type: "tenants",
          attributes: {
            name: "Bench",
            slug: settings.tenantSlug,
            ownerEmail: settings.ownerEmail,
            settings: { security: { mfaRequired: false } },
          },
        },
      },
    }),
    201,
    "create tenant",
  );
  const tenantId = tenant.json.data.id as string;
  const invitation = await readMail(settings.ownerEmail, "You are invited");
  const invitationToken = /token=([\w-]+)/u.exec(invitation)?.[1];
  const owner = createClient();
  await expectStatus(
    owner("/api/platform/v1/auth/invitations/accept", {
      body: { token: invitationToken, displayName: "Bench Owner" },
      contentType: "application/json",
    }),
    201,
    "accept invitation",
  );
  const me = await expectStatus(owner("/api/platform/v1/auth/me"), 200, "me");
  const ownerId = me.json.data.id as string;
  const token = await expectStatus(
    owner(`/api/platform/v1/organization/users/${ownerId}/tokens`, {
      body: { data: { type: "personal-access-tokens", attributes: { name: "bench" } } },
    }),
    201,
    "create token",
  );
  const secret = token.json.meta.secret as string;
  for (let attempt = 0; ; attempt += 1) {
    const license = await owner("/api/platform/v1/organization/licenses", {
      body: {
        data: {
          type: "licenses",
          relationships: { product: { data: { type: "products", id: settings.productSlug } } },
        },
      },
    });
    if (license.status === 201) break;
    if (attempt > 50) throw new Error(`acquire license: ${license.status} ${JSON.stringify(license.json)}`);
    await sleep(500);
  }
  await expectStatus(
    owner("/api/platform/v1/webhook/subscriptions", {
      body: {
        data: {
          type: "webhook-subscriptions",
          attributes: { url: `${settings.receiverUrl}/hook`, eventTypes: ["*"] },
        },
      },
    }),
    201,
    "subscribe webhook",
  );
  const credentials = createProductCredentials({
    platformUrl: settings.platformUrl,
    productSlug: settings.productSlug,
    clientSecret: settings.productSecret,
  });
  const product = createPlatformClient({
    platformUrl: settings.platformUrl,
    transport: credentials.forTenant(tenantId),
  });
  const gateway = `mcp_gateway/gateway:${tenantId}`;
  const server = `mcp_gateway/server:${settings.serverId}`;
  const tool = `mcp_gateway/tool:${settings.toolId}`;
  const tenantRef = `tenant:${tenantId}`;
  // The platform writes the gateway's SpiceDB fragment after it read the
  // manifest, which may still be under way: retried until it is there.
  for (let attempt = 0; ; attempt += 1) {
    try {
      await writeRelationships();
      break;
    } catch (error) {
      if (attempt > 60) throw error;
      await sleep(1_000);
    }
  }
  return { tenantId, ownerId, token: secret };

  async function writeRelationships(): Promise<void> {
    await product.authz.updateRelationships({
      updates: [
        touch(gateway, "tenant", tenantRef),
        touch(server, "tenant", tenantRef),
        touch(server, "gateway", gateway),
        touch(server, "approved", `user:${ownerId}`),
        touch(tool, "tenant", tenantRef),
        touch(tool, "server", server),
        touch(tool, "approved", `user:${ownerId}`),
        touch(tool, "grantee", `user:${ownerId}`),
      ],
    });
  }
}
