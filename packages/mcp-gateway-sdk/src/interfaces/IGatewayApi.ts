import type { Client } from "openapi-fetch";
import type { paths } from "../generated/v1.ts";

/** The `openapi-fetch` client of the gateway API the resources send their requests with. */
export interface IGatewayApi extends Client<paths> {}
