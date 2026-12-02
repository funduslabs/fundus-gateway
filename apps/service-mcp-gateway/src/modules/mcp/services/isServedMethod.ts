import { acceptedNotifications } from "../mcpConstants.ts";
import { mcpMethods } from "./mcpMethods.ts";

/** Whether the endpoint serves a method, as a request or as a notification. */
export function isServedMethod(method: string): boolean {
  return Object.hasOwn(mcpMethods, method) || acceptedNotifications.includes(method);
}
