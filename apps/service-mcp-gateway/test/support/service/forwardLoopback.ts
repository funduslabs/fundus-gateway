/**
 * @file The loopback forwarder of a gateway container, run by plain Node in
 * the container whose network namespace the gateway shares
 * (`startGateway`): every port `POST /ports/<port>?to=<host>:<port>` names
 * listens on the loopback (IPv4 and IPv6, so `localhost` works either way)
 * and is passed on to that address: the same port of
 * `host.testcontainers.internal`, the test machine, or a port of another
 * container on the Docker network. So the gateway
 * reaches its dependencies at the addresses the test configuration names.
 * `GET /inside?url=<url>` answers as `url` answers in the namespace, for
 * what the gateway serves on its loopback only.
 * Imports nothing but Node's own modules.
 */
import { createServer as createHttpServer } from "node:http";
import { connect, createServer } from "node:net";

/** The ports forwarded so far, each once it listens. */
const forwarded = new Map<number, Promise<void>>();

/** Listens on a port of the loopback and passes each connection on to the target. */
function forward(port: number, targetHost: string, targetPort: number): Promise<void> {
  const known = forwarded.get(port);
  if (known !== undefined) return known;
  const listening = new Promise<void>((resolve, reject) => {
    const server = createServer((client) => {
      const target = connect(targetPort, targetHost);
      client.pipe(target).pipe(client);
      client.on("error", () => target.destroy());
      target.on("error", () => client.destroy());
    });
    server.once("error", reject);
    server.listen(port, resolve);
  });
  forwarded.set(port, listening);
  return listening;
}

const control = createHttpServer((request, response) => {
  const inside = new URL(request.url ?? "/", "http://forwarder").searchParams.get("url");
  if (request.method === "GET" && inside !== null) {
    fetch(inside).then(
      async (answer) =>
        response
          .writeHead(answer.status, { "content-type": answer.headers.get("content-type") ?? "text/plain" })
          .end(await answer.text()),
      (error: unknown) => response.writeHead(502).end(String(error)),
    );
    return;
  }
  const [, port, targetHost, targetPort] = /^\/ports\/(\d+)\?to=([^:]+):(\d+)$/.exec(request.url ?? "") ?? [];
  if (request.method !== "POST" || port === undefined || targetHost === undefined) {
    response.writeHead(404).end();
    return;
  }
  forward(Number(port), targetHost, Number(targetPort)).then(
    () => response.writeHead(204).end(),
    (error: unknown) => response.writeHead(500).end(String(error)),
  );
});

control.listen(Number(process.env["CONTROL_PORT"]), "0.0.0.0");
