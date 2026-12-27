import type { TlsFiles } from "./TlsSetup.ts";

/** The TLS files of the real platform's services (`createPlatformTls`), all of one internal authority. */
export interface PlatformTls {
  /** `service-platform`, for the host name `platform`. */
  readonly platform: TlsFiles;
  /** `service-proxy`, for the host name `proxy`. */
  readonly proxy: TlsFiles;
  /** `mcp-gateway`, for the host name `mcp-gateway`: the gateway under test. */
  readonly mcpGateway: TlsFiles;
}
