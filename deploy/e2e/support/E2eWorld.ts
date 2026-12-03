import { World } from "@cucumber/cucumber";
import type { CookieJar } from "./CookieJar.ts";
import type { HttpResponse } from "./interfaces/HttpResponse.ts";
import type { OAuthClient } from "./interfaces/OAuthClient.ts";

/** The authorization server's metadata the steps use (RFC 8414). */
export interface AuthorizationServerMetadata {
  readonly issuer: string;
  readonly authorization_endpoint: string;
  readonly token_endpoint: string;
  readonly registration_endpoint?: string;
  readonly response_types_supported?: readonly string[];
  readonly grant_types_supported?: readonly string[];
  readonly code_challenge_methods_supported?: readonly string[];
}

/** One scenario: the MCP URL, what the clients discovered, the clients and the browser they use. */
export class E2eWorld extends World {
  /** The MCP URL of the client setup the person read. */
  mcpUrl?: string;
  /** The resource metadata URL of the last `401` challenge. */
  resourceMetadataUrl?: string;
  /** The authorization server named in the resource metadata. */
  authorizationServer?: string | undefined;
  metadata?: AuthorizationServerMetadata;
  readonly clients = new Map<string, OAuthClient>();
  /** The client whose authorization request is in flight. */
  requester?: string;
  /** The browser of the authorization request in flight. */
  browser?: CookieJar;
  /** Where the browser was sent last. */
  redirect?: URL;
  /** The consent the browser was sent to. */
  authorizationId?: string;
  lastResponse?: HttpResponse;
  /** The server registered in the scenario, its prefix and its tool's re-approval. */
  serverId?: string;
  serverPrefix?: string;
  approvalId?: string;
  /** The team created in the scenario. */
  teamId?: string;
  /** The grants the scenario made, revoked after it so later scenarios see no grant. */
  grantIds?: string[];
  /** The kill switch the scenario triggered, lifted after it. */
  killSwitchId?: string;
  /** Whether the scenario asked to stop the installation's owner. */
  stoppedOwner?: boolean;
  /** When the scenario's audited call was made, the start of its audit filters. */
  auditFrom?: string;
  /** Whether the installation's server was in observe mode before the scenario switched it. */
  observedBefore?: boolean;
  /** The tool the overview counted the scenario's blocked call under. */
  blockedToolId?: string;
  /** The audit record of the scenario's call and the pseudonym it names. */
  auditRecordId?: string;
  pseudonym?: string;
  /** The lines of the scenario's export. */
  exported?: string;
  /** The console session of the second person of a four-eyes step. */
  secondSession?: CookieJar;
  /** The re-identification the scenario requested, and the answer of its reveal. */
  reidentificationId?: string;
  revealed?: {
    readonly data: { readonly attributes: Record<string, unknown> };
    readonly meta: { readonly identity: { readonly userId: string } };
  };

  /** The Protected Resource Metadata URL of the MCP URL (RFC 9728 §3.1). */
  resourceMetadataUrlOf(): string {
    if (this.mcpUrl === undefined) throw new Error("The MCP URL is not known yet in this scenario.");
    const url = new URL(this.mcpUrl);
    return `${url.origin}/.well-known/oauth-protected-resource${url.pathname}`;
  }
}
