/** A call the platform's internal address received (`startInternalPlatform`). */
export interface InternalPlatformCall {
  readonly method: string;
  readonly path: string;
  /** The common name of the client certificate the call presented. */
  readonly peer: string | undefined;
  /** `Authorization`, if the call had one. */
  readonly authorization?: string;
  /** `grant_type` of a call to the token endpoint. */
  readonly grantType?: string;
  /** `subject_token` of a token exchange at the token endpoint. */
  readonly subjectToken?: string;
}

/** The platform's internal address of a scenario: HTTPS with mutual TLS in front of the fake platform. */
export interface InternalPlatform {
  /** `https://127.0.0.1:<port>`, for the gateway's `platform.internalUrl`. */
  readonly url: string;
  /** Every call it received, oldest first. */
  readonly calls: readonly InternalPlatformCall[];
  readonly close: () => Promise<void>;
}
