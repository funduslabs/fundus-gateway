// Tests of deploy/generate-certificates.sh: Node.js has to accept what it creates, also with the openssl of macOS
// (LibreSSL), which signs with SHA-1 when it is given no digest.
import { strictEqual } from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { X509Certificate } from "node:crypto";
import { once } from "node:events";
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { connect, createServer } from "node:tls";

const folder = mkdtempSync(join(tmpdir(), "fundus-certificates-"));
const read = (file: string): Buffer => readFileSync(join(folder, "certificates", file));

void describe("generate-certificates.sh", () => {
  before(() => {
    const script = join(folder, "generate-certificates.sh");
    copyFileSync(new URL("../deploy/generate-certificates.sh", import.meta.url), script);
    execFileSync("sh", [script], { stdio: "pipe" });
  });
  after(() => rmSync(folder, { recursive: true, force: true }));

  void it("signs the certificates it issues with SHA-256", () => {
    for (const name of ["platform", "proxy", "app-platform", "modules/gateway", "products/gateway"]) {
      strictEqual(new X509Certificate(read(`${name}/tls.crt`)).signatureAlgorithm, "ecdsa-with-SHA256", name);
    }
  });

  void it("creates certificates with which a TLS connection succeeds", async (context) => {
    const files = (name: string) => ({
      ca: read(`${name}/ca.crt`),
      cert: read(`${name}/tls.crt`),
      key: read(`${name}/tls.key`),
    });
    const server = createServer({ ...files("products/gateway"), requestCert: true }, (socket) =>
      socket.end(),
    );
    // Also after a failure: a listening server would keep the test running.
    context.after(() => server.close());
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const { port } = server.address() as AddressInfo;
    const socket = connect({ ...files("platform"), port, host: "127.0.0.1", servername: "gateway" });
    await once(socket, "secureConnect");
    strictEqual(socket.authorized, true);
    socket.destroy();
  });
});
