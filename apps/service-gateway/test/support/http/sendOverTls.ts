import { readFileSync } from "node:fs";
import { request as httpsRequest } from "node:https";
import {
  type IReceivedResponse,
  type ISendHttpRequestArgs,
  toReceivedResponse,
} from "@fundusstack/testing-sdk/steps";
import type { TlsFiles } from "../interfaces/TlsSetup.ts";

/** Input of `sendOverTls`. */
export interface OverTlsInput extends ISendHttpRequestArgs {
  /** The client certificate, its key and the authority whose server certificates are accepted. */
  readonly client: TlsFiles;
  /** The name the server's certificate is for. */
  readonly servername: string;
  /** Holds back the last byte of the body until it settles. */
  readonly holdBack?: Promise<void>;
}

/**
 * Sends a request to a service of the real platform's network at its port on
 * 127.0.0.1, over mutual TLS as another service of the installation does.
 */
export function sendOverTls(input: OverTlsInput): Promise<IReceivedResponse> {
  const body = Buffer.from(input.body ?? "");
  return new Promise((resolve, reject) => {
    const outgoing = httpsRequest(
      {
        host: "127.0.0.1",
        port: input.port,
        method: input.method,
        path: input.path,
        headers: { ...input.headers, host: input.host, "content-length": String(body.length) },
        servername: input.servername,
        ca: readFileSync(input.client.authorityFile, "utf8"),
        cert: readFileSync(input.client.certificateFile, "utf8"),
        key: readFileSync(input.client.privateKeyFile, "utf8"),
        agent: false,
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
    if (input.holdBack === undefined) {
      outgoing.end(body);
      return;
    }
    outgoing.write(body.subarray(0, -1));
    void input.holdBack.then(() => outgoing.end(body.subarray(-1)));
  });
}
