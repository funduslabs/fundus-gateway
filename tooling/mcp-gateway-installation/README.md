# @fundusstack/mcp-gateway-installation

Tooling package (not published) of the MCP Gateway: a client of a running
installation, such as the Compose bundle of `deploy/`, as a browser and an
MCP client reach it. The benchmark of the call path
(`apps/service-mcp-gateway/bench/call-path`) and the seed of the local demo
(`scripts/demo`) use it.

| Export           | Purpose                                                                                       |
| ---------------- | --------------------------------------------------------------------------------------------- |
| `environment`    | The installation's URL, Mailpit's and the e-mail address of the tenant's owner                |
| `sendRequest`    | One HTTP request to the installation, and only there, with `Origin` on a browser's writes     |
| `callApi`        | A JSON call of an API through the installation's origin, with a console session (`CookieJar`) |
| `signIn`         | Signs a person in with the mailed code (and an authenticator code where the tenant asks)      |
| `readMail`       | The text of the next mail to an address in Mailpit; `skipMails` marks older ones as read      |
| `connectClient`  | An MCP client's connection: the `401`, registration (RFC 7591), PKCE and consent              |
| `sendMcpRequest` | One MCP request with an access token                                                          |
| `totpOf`         | The current code of an authenticator URI                                                      |
| `pkce`           | A PKCE verifier and its S256 challenge                                                        |
| `expectStatus`   | The body of a response, or an error naming its status                                         |

| Variable                         | Default                        | Meaning                                                  |
| -------------------------------- | ------------------------------ | -------------------------------------------------------- |
| `INSTALLATION_URL`               | `http://fundus.localhost:3000` | The installation's origin (`FUNDUS_PORT` moves the port) |
| `INSTALLATION_MAILPIT_URL`       | `http://127.0.0.1:8025`        | Mailpit (`MAILPIT_PORT` moves the port)                  |
| `INSTALLATION_LOCALHOST_ADDRESS` | `127.0.0.1`                    | Where `*.localhost` resolves                             |
