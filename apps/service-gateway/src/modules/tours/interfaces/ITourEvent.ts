import type { IGatewayEventData } from "@fundusstack/gateway-sdk/contracts";

/** An event of the guided tour as `gatewayOutbox.emitEvent` takes it, without its actor. */
export type ITourEvent =
  | {
      readonly type: "gateway.tour.started";
      readonly data: IGatewayEventData<"gateway.tour.started">;
    }
  | {
      readonly type:
        | "gateway.tour.step_reached"
        | "gateway.tour.tool_called"
        | "gateway.tour.left"
        | "gateway.tour.finished";
      readonly data: IGatewayEventData<"gateway.tour.step_reached">;
    };
