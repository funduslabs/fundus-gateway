import { defineErrorHandler } from "nitro";
import { answerError } from "./services/answerError.ts";
import { isH3Event } from "./services/isH3Event.ts";

// Nitro passes the H3Event of the request, typed by its `HTTPEvent` interface.
export default defineErrorHandler((error, event) =>
  isH3Event(event) ? answerError(error, event) : undefined,
);
