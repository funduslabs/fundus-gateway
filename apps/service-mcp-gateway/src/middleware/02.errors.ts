import { handOverErrors } from "@funduslabs/server";
import { defineMiddleware } from "nitro";

/**
 * Hands errors of routes and route middleware to the `errorHandler`
 * (`src/errorHandler.ts`) without h3 printing expected ones as crashes.
 */
export default defineMiddleware(handOverErrors);
