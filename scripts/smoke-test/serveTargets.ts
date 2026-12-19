/**
 * @file The target systems of the Compose smoke test (`compose.sh`), as a
 * tenant's systems outside the installation that the MCP gateway reaches only
 * through the way out of the platform's gateway. One container, `targets`,
 * outside the way out's `clusterNetworks`, serving HTTPS with a certificate
 * of the smoke test's own authority, which the platform's gateway trusts
 * (`NODE_EXTRA_CA_CERTS` in compose.yaml):
 *
 * - `https://targets:4445/mcp`: an MCP server that demands a client
 *   certificate. It refuses a connection without one and records the subject
 *   and issuer of every certificate it got.
 * - `https://targets:4444/mcp`: an MCP server that accepts only tokens of the
 *   authorization server below; people connect their accounts to it
 *   (`oauth_per_person`).
 * - `https://targets:4443`: that OAuth authorization server, with discovery,
 *   registration and the code flow with PKCE, which consents at once.
 *
 * Each is a stub of the service's features
 * (`apps/service-mcp-gateway/test/support/stubs/servers/`) on loopback
 * behind a TLS server of its own. The control port 4100, published on the
 * test machine, answers `GET /client-certificates` and `GET /browse?url=<url>`:
 * a `GET` from inside the container that does not follow a redirect, as the
 * person's browser at the authorization server, signed in there as
 * `first-run-owner` (`{ status, location }`).
 * No dependencies: it runs with plain Node and the stubs' sources.
 */
import { readFileSync } from "node:fs";
import { createServer as createHttpServer, request } from "node:http";
import { createServer as createHttpsServer } from "node:https";
import type { TLSSocket } from "node:tls";
import { startStubAuthorizationServer } from "../../apps/service-mcp-gateway/test/support/stubs/servers/startStubAuthorizationServer.ts";
import { startStubMcpServer } from "../../apps/service-mcp-gateway/test/support/stubs/servers/startStubMcpServer.ts";
import type { StubTool } from "../../apps/service-mcp-gateway/test/support/stubs/servers/interfaces/StubTool.ts";

/** The name the gateway reaches the container at, which its certificate names. */
const HOST = "targets";

/** The certificate of `targets` and its key, signed by the smoke test's authority. */
const tls = {
  cert: readFileSync(process.env["TLS_CERTIFICATE"] ?? "/run/targets/tls.crt"),
  key: readFileSync(process.env["TLS_KEY"] ?? "/run/targets/tls.key"),
};

/** A tool of the stub servers. */
const tool = (name: string): StubTool => ({
  definition: { name, description: `The ${name} tool.`, inputSchema: { type: "object" } },
});

/** Subject and issuer of every client certificate the mTLS server got. */
const clientCertificates: { subject: string; issuer: string }[] = [];

/**
 * Serves HTTPS on `port` in front of the HTTP server on loopback `target`.
 * With `requireClientCertificate` a connection without a client certificate
 * gets no answer: the handshake asks for one, and the request is refused.
 */
function terminateTls(port: number, target: number, requireClientCertificate = false): void {
  createHttpsServer(
    { ...tls, requestCert: requireClientCertificate, rejectUnauthorized: false },
    (incoming, outgoing) => {
      if (requireClientCertificate) {
        const certificate = (incoming.socket as TLSSocket).getPeerCertificate();
        if (certificate.subject === undefined) {
          outgoing.writeHead(403, { "content-type": "text/plain" }).end("A client certificate is required.");
          return;
        }
        clientCertificates.push({
          subject: String(certificate.subject.CN ?? ""),
          issuer: String(certificate.issuer.CN ?? ""),
        });
      }
      const proxied = request(
        {
          host: "127.0.0.1",
          port: target,
          method: incoming.method,
          path: incoming.url,
          headers: incoming.headers,
        },
        (answer) => {
          outgoing.writeHead(answer.statusCode ?? 502, answer.headers);
          answer.pipe(outgoing);
        },
      );
      proxied.once("error", () => outgoing.destroy());
      incoming.pipe(proxied);
    },
  ).listen(port, "0.0.0.0");
}

const authorizationServer = await startStubAuthorizationServer({
  port: 5201,
  origin: `https://${HOST}:4443`,
});
await startStubMcpServer({
  tools: [tool("read")],
  authorizationServer,
  port: 5202,
  origin: `https://${HOST}:4444`,
});
await startStubMcpServer({ tools: [tool("search")], port: 5203, origin: `https://${HOST}:4445` });
terminateTls(4443, 5201);
terminateTls(4444, 5202);
terminateTls(4445, 5203, true);

createHttpServer((incoming, outgoing) => {
  const url = new URL(incoming.url ?? "/", "http://control");
  const json = (value: unknown): void => {
    outgoing.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(value));
  };
  if (url.pathname === "/client-certificates") return json(clientCertificates);
  const target = url.pathname === "/browse" ? url.searchParams.get("url") : null;
  if (target === null) {
    outgoing.writeHead(404).end();
    return;
  }
  // The authorization server only, by the name its certificate holds.
  // The stub consents at once for the account its header names: the person signed in at the target.
  fetch(target.replace(`https://${HOST}:4443/`, "http://127.0.0.1:5201/"), {
    redirect: "manual",
    headers: { "x-stub-subject": "first-run-owner" },
  }).then(
    (answer) => json({ status: answer.status, location: answer.headers.get("location") }),
    (error: unknown) => outgoing.writeHead(502).end(String(error)),
  );
}).listen(4100, "0.0.0.0");
