import { request as httpsRequest } from "node:https";
import {
  sendHttpRequest,
  toReceivedResponse,
  type ISendHttpRequestArgs,
  type IReceivedResponse,
} from "@fundusstack/testing-sdk/steps";
import type { GatewayWorld } from "../GatewayWorld.ts";

/**
 * Sends one request to a gateway container: over plain HTTP, or over HTTPS
 * with the scenario's client (`world.tlsClient`) when the gateway serves
 * mutual TLS: it accepts the gateway's certificate of the internal authority
 * only and presents the client certificate the scenario chose, if any.
 */
export async function sendToService(
  world: GatewayWorld,
  input: ISendHttpRequestArgs,
): Promise<IReceivedResponse> {
  const client = world.tlsClient;
  if (client === undefined) return sendHttpRequest(input);
  const body = input.body === undefined ? undefined : Buffer.from(input.body);
  return new Promise<IReceivedResponse>((resolve, reject) => {
    const outgoing = httpsRequest(
      {
        host: "127.0.0.1",
        port: input.port,
        method: input.method,
        path: input.path,
        headers: {
          ...input.headers,
          host: input.host,
          ...(body === undefined ? {} : { "content-length": String(body.length) }),
        },
        ca: client.authority,
        servername: "localhost",
        agent: false,
        ...(client.certificate === undefined ? {} : client.certificate),
      },
      (incoming) => {
        const chunks: Buffer[] = [];
        incoming.on("data", (chunk: Buffer) => chunks.push(chunk));
        incoming.on("end", () =>
          resolve(toReceivedResponse({ incoming, body: Buffer.concat(chunks).toString("utf8") })),
        );
        incoming.on("error", reject);
      },
    );
    outgoing.on("error", reject);
    outgoing.end(body);
  });
}
