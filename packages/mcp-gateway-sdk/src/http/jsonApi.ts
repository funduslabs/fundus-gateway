import { createJsonApiClient } from "@fundusstack/api-client";

/** The JSON:API client core of `@fundusstack/api-client` for the gateway: its errors name "the gateway". */
export const jsonApi = createJsonApiClient({ service: "gateway" });
