/** How a client registered at the target beforehand authenticates at its token endpoint (RFC 6749 §2.3.1). */
export const oauthClientAuthMethods = ["client_secret_basic", "client_secret_post", "none"] as const;
