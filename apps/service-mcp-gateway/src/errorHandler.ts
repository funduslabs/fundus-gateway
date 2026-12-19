import { defineErrorHandler, type H3Event } from "nitro";
import { answerError } from "./services/answerError.ts";

// Nitro passes the H3Event of the request, typed by its `HTTPEvent` interface.
export default defineErrorHandler((error, event) => answerError(error, event as H3Event));
