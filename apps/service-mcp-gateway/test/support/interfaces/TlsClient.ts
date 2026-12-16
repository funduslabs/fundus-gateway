/** How the scenario's requests reach a gateway that serves mutual TLS (`sendToService`). */
export interface TlsClient {
  /** The authority, as PEM, whose server certificate the client accepts. */
  readonly authority: string;
  /** The client certificate and its key, as PEM, that the client presents; none when absent. */
  readonly certificate?: { readonly cert: string; readonly key: string };
}
