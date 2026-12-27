import type { IGatewayActor } from "./IGatewayActor.ts";
import type { IGatewayEventAudience } from "./IGatewayEventAudience.ts";
import type { IGatewayEventData } from "./IGatewayEventData.ts";
import type { IGatewayEventType } from "./IGatewayEventType.ts";

/**
 * An event the gateway emits, in the plain envelope, as {@link eventSchema}
 * accepts it: one of its types with that type's `data`, an actor by id and
 * the audience of the type.
 */
export type IGatewayEvent<TType extends IGatewayEventType = IGatewayEventType> =
  TType extends IGatewayEventType
    ? {
        id: string;
        type: TType;
        tenantId: string;
        occurredAt: string;
        actor: IGatewayActor;
        data: IGatewayEventData<TType>;
        audience: IGatewayEventAudience[];
      }
    : never;
