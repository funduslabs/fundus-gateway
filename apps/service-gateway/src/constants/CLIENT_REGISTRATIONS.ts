/**
 * How the OAuth client of the gateway is registered at the authorization
 * server: dynamic client registration, a client id metadata document, or
 * a client the installation registers by hand.
 */
export const CLIENT_REGISTRATIONS = ["dynamic", "client_id_metadata_document", "pre_registered"] as const;
