import { randomBytes } from "node:crypto";
import { createServer, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import type { AzureKeyVaultStub } from "./AzureKeyVaultStub.ts";

/** The access token the stub's token endpoint issues and its vault requires. */
const ACCESS_TOKEN = "stub-entra-access-token";

/** Path of a secret read: `/secrets/<name>/` or `/secrets/<name>/<version>`. */
const SECRET_PATH = /^\/secrets\/([A-Za-z0-9-]+)\/([0-9a-f]{32})?$/u;

/** Writes a JSON answer. */
function answer(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
}

/**
 * Starts the Azure Key Vault stub on loopback for the vault `vaultName`:
 * `POST /<entra tenant>/oauth2/v2.0/token` issues a token for the client
 * credentials grant with its client secret, `GET /secrets/<name>/` reads
 * a secret with that token, as Key Vault answers it (the secret's id names
 * `https://<vaultName>.vault.azure.net`, as the provider checks), and any
 * other request without a token is `401`, as Key Vault answers a probe.
 */
export async function startAzureKeyVaultStub(vaultName: string): Promise<AzureKeyVaultStub> {
  const clientSecret = randomBytes(16).toString("hex");
  const secrets = new Map<string, { value: string; version: string }>();
  const forbidden = new Set<string>();
  const server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      const url = new URL(request.url ?? "/", "http://stub");
      if (request.method === "POST" && url.pathname.endsWith("/oauth2/v2.0/token")) {
        const form = new URLSearchParams(Buffer.concat(chunks).toString("utf8"));
        if (form.get("grant_type") !== "client_credentials" || form.get("client_secret") !== clientSecret) {
          answer(response, 401, { error: "invalid_client", error_codes: [7000215] });
          return;
        }
        answer(response, 200, { token_type: "Bearer", access_token: ACCESS_TOKEN, expires_in: 3600 });
        return;
      }
      if (request.headers.authorization !== `Bearer ${ACCESS_TOKEN}`) {
        answer(response, 401, { error: { code: "Unauthorized", message: "No token." } });
        return;
      }
      const match = request.method === "GET" ? SECRET_PATH.exec(url.pathname) : null;
      const name = match?.[1]?.toLowerCase();
      const secret = name === undefined ? undefined : secrets.get(name);
      if (name !== undefined && forbidden.has(name)) {
        answer(response, 403, { error: { code: "Forbidden", message: "Caller is not authorized." } });
      } else if (name === undefined || secret === undefined) {
        answer(response, 404, { error: { code: "SecretNotFound", message: "Not found." } });
      } else {
        answer(response, 200, {
          value: secret.value,
          id: `https://${vaultName}.vault.azure.net/secrets/${name}/${secret.version}`,
          attributes: { enabled: true },
        });
      }
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    clientSecret,
    setSecret: (name, value) => {
      secrets.set(name.toLowerCase(), { value, version: randomBytes(16).toString("hex") });
      forbidden.delete(name.toLowerCase());
    },
    deleteSecret: (name) => {
      secrets.delete(name.toLowerCase());
    },
    forbidSecret: (name) => {
      forbidden.add(name.toLowerCase());
    },
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}
