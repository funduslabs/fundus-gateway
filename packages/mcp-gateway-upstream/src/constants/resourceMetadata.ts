/**
 * The Protected Resource Metadata URL of each `upstream_unauthorized`
 * error, kept beside the error instead of in its details: the URL comes
 * from the upstream server and may repeat a rejected credential, so it must
 * not reach logs or error documents.
 */
export const resourceMetadata = new WeakMap<object, string>();
