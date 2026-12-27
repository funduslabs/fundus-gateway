import type { IncomingMessage } from "node:http";
import { createServer } from "node:https";
import type { AddressInfo } from "node:net";
import { createMtlsServerOptions, loadTlsIdentity, peerCommonNameOf } from "@fundusstack/server-sdk/mtls";
import type { InternalPlatform, InternalPlatformCall } from "../interfaces/InternalPlatform.ts";
import type { TlsFiles } from "../interfaces/TlsSetup.ts";
import { exposeHostPort } from "../service/hostPorts.ts";

/** Request headers that belong to one connection and are not passed on. */
const HOP_BY_HOP = new Set(["connection", "keep-alive", "transfer-encoding", "host", "content-length"]);

/**
 * The platform's internal address, as `platform.internalAddress` serves it
 * (or, with the secret provider's files and address, the provider's inside
 * an installation with mutual TLS):
 * HTTPS with the files of `files`, refusing in the handshake every client
 * without a certificate of their authority. It records every call with the
 * common name of the client certificate, its `Authorization` and, at the
 * token endpoint, its grant and subject token, and passes it on (a call
 * with a bearer token after `refuseNextBearerCall` gets `401` instead) to the fake
 * platform at `platformUrl`. Reachable for the gateway containers at the
 * same address (`exposeHostPort`).
 */
export async function startInternalPlatform(files: TlsFiles, platformUrl: string): Promise<InternalPlatform> {
  const identity = loadTlsIdentity({ files: { ...files, reloadInterval: 60_000 } });
  if (!identity.isOk) throw new Error(identity.error.detail);
  const options = createMtlsServerOptions({ identity: identity.value });
  if (options === undefined) throw new Error("The internal platform has no server identity.");
  const calls: InternalPlatformCall[] = [];
  const refusal = { next: false };
  const server = createServer({ ...options, ca: [...options.ca] }, (request, response) => {
    const path = request.url ?? "/";
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      const call = callOf(request, path, Buffer.concat(chunks));
      calls.push(call);
      if (refusal.next && call.authorization?.startsWith("Bearer ") === true) {
        refusal.next = false;
        response.writeHead(401, { "content-type": "application/vnd.api+json", "www-authenticate": "Bearer" });
        response.end(
          JSON.stringify({ errors: [{ status: "401", code: "unauthenticated", title: "Unauthenticated" }] }),
        );
        return;
      }
      const headers = new Headers();
      for (const [name, value] of Object.entries(request.headers)) {
        if (HOP_BY_HOP.has(name) || value === undefined) continue;
        headers.set(name, Array.isArray(value) ? value.join(", ") : value);
      }
      const body = chunks.length === 0 ? undefined : Buffer.concat(chunks);
      fetch(new URL(path, platformUrl), {
        method: request.method ?? "GET",
        headers,
        redirect: "manual",
        ...(body === undefined ? {} : { body }),
      })
        .then(async (answer) => {
          const answered: Record<string, string> = {};
          answer.headers.forEach((value, name) => {
            if (!HOP_BY_HOP.has(name) && name !== "content-encoding") answered[name] = value;
          });
          response.writeHead(answer.status, answered);
          response.end(Buffer.from(await answer.arrayBuffer()));
        })
        .catch(() => {
          response.writeHead(502);
          response.end();
        });
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  await exposeHostPort(port);
  return {
    url: `https://127.0.0.1:${port}`,
    calls,
    refuseNextBearerCall: () => {
      refusal.next = true;
    },
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

/** What a call to the internal address shows: who called, with which credential. */
function callOf(request: IncomingMessage, path: string, body: Buffer): InternalPlatformCall {
  const form = request.headers["content-type"]?.startsWith("application/x-www-form-urlencoded")
    ? new URLSearchParams(body.toString("utf8"))
    : undefined;
  const grantType = form?.get("grant_type") ?? undefined;
  const subjectToken = form?.get("subject_token") ?? undefined;
  return {
    method: request.method ?? "GET",
    path,
    peer: peerCommonNameOf(request.socket),
    ...(request.headers.authorization === undefined ? {} : { authorization: request.headers.authorization }),
    ...(grantType === undefined ? {} : { grantType }),
    ...(subjectToken === undefined ? {} : { subjectToken }),
  };
}
