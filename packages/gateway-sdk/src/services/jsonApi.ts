import { createJsonApiClient, type IJsonApiClient } from "@fundusstack/platform-sdk/api";

/** The JSON:API client core of `@fundusstack/platform-sdk/api` for the gateway: its errors name "the gateway". */
export const jsonApi: IJsonApiClient = createJsonApiClient({ service: "gateway" });
