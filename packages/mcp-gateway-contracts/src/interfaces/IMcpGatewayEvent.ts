import type { IMcpGatewayActor } from "./IMcpGatewayActor.ts";
import type { IMcpGatewayEventAudience } from "./IMcpGatewayEventAudience.ts";
import type { IMcpGatewayEventData } from "./IMcpGatewayEventData.ts";
import type { IMcpGatewayEventType } from "./IMcpGatewayEventType.ts";

/**
 * An event the gateway emits, in the plain envelope, as {@link eventSchema}
 * accepts it: one of its types with that type's `data`, an actor by id and
 * the audience of the type.
 */
export type IMcpGatewayEvent<TType extends IMcpGatewayEventType = IMcpGatewayEventType> =
  TType extends IMcpGatewayEventType
    ? {
        id: string;
        type: TType;
        tenantId: string;
        occurredAt: string;
        actor: IMcpGatewayActor;
        data: IMcpGatewayEventData<TType>;
        audience: IMcpGatewayEventAudience[];
      }
    : never;
