// Runs the image of module-mcp-gateway (Dockerfile): the module's build in
// /srv, or in /srv-tour the one with the guided tour, served by
// @fundusstack/server-sdk/static, as fundusstack's app-platform image does. The
// section `moduleMcpGateway` of fundus.config.yaml chooses the build
// (`directory`) and adds the TLS files of mutual TLS with the internal
// authority; the image's own file has neither. `node serve.js health` is the health check of the image.
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { runStaticServer } from "@fundusstack/server-sdk/static";

const port = 8080;

/** Whether `/health/live` answers 200 over the scheme of `request`. */
function isLiveOver(request: typeof httpsRequest, scheme: "http" | "https"): Promise<boolean> {
  return new Promise((resolve) => {
    // No client certificate; the server's is not checked, as it names the
    // Service, not 127.0.0.1.
    const sent = request(
      `${scheme}://127.0.0.1:${port}/health/live`,
      { rejectUnauthorized: false },
      (response) => {
        response.resume();
        resolve(response.statusCode === 200);
      },
    );
    sent.once("error", () => resolve(false));
    sent.end();
  });
}

if (process.argv[2] === "health") {
  const isLive = (await isLiveOver(httpsRequest, "https")) || (await isLiveOver(httpRequest, "http"));
  process.exit(isLive ? 0 : 1);
}

// `mf-manifest.json` is the entry, fetched again on every load; every file
// below /static/ has a content hash in its name. No app shell: a missing
// file is 404.
const started = await runStaticServer({
  section: "moduleMcpGateway",
  defaults: { directory: "/srv", immutablePrefix: "/static/", port },
  service: { name: "module-mcp-gateway", version: process.env.FUNDUS_VERSION ?? "0.0.0-dev" },
});
if (!started.isOk) {
  process.stderr.write(`${started.error.detail}\n`);
  process.exit(1);
}
