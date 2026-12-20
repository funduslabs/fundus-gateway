/** A certificate and its key, as PEM. */
export interface PemPair {
  readonly cert: string;
  readonly key: string;
}

/** The TLS files of one service, as `tlsFilesSchema` names them. */
export interface TlsFiles {
  readonly certificateFile: string;
  readonly privateKeyFile: string;
  readonly authorityFile: string;
}

/**
 * The internal authority of a scenario (`createTlsSetup`) and what it issued,
 * and a second authority the gateway does not trust.
 */
export interface TlsSetup {
  /** The internal authority's certificate, as PEM. */
  readonly authority: string;
  /** The gateway's files: server and client certificate `mcp-gateway` for 127.0.0.1. */
  readonly gateway: TlsFiles;
  /** The files of the platform's internal address: server and client certificate `service-platform` for 127.0.0.1. */
  readonly platform: TlsFiles;
  /** The files of the secret provider's internal address: server certificate `secret-provider` for 127.0.0.1. */
  readonly secretProvider: TlsFiles;
  /** A client certificate `service-gateway` of the internal authority. */
  readonly trustedClient: PemPair;
  /** A client certificate `service-gateway` of another authority. */
  readonly foreignClient: PemPair;
}
