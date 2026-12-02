import { createJsonApiClient } from "@funduslabs/api-client";

/** The JSON:API client core of `@funduslabs/api-client` for the gateway: its errors name "the gateway". */
export const jsonApi = createJsonApiClient({ service: "gateway" });
