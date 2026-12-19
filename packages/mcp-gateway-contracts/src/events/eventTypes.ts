import type { IMcpGatewayEventType } from "../interfaces/IMcpGatewayEventType.ts";
import { eventCatalogue } from "./eventCatalogue.ts";

/**
 * Whether a key is an event type of {@link eventCatalogue}.
 *
 * @param key - A key of the catalogue as `Object.keys` lists it.
 * @returns `true` when the catalogue has an entry of that name.
 */
function isEventType(key: string): key is IMcpGatewayEventType {
  return Object.hasOwn(eventCatalogue, key);
}

/** Every event type of {@link eventCatalogue}, in its order. */
export const eventTypes: IMcpGatewayEventType[] = Object.keys(eventCatalogue).filter(isEventType);
