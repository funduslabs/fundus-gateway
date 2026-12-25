import type { IMcpGatewayEventData } from "@fundusstack/mcp-gateway-contracts";

/** An event of the guided tour as `gatewayOutbox.emitEvent` takes it, without its actor. */
export type ITourEvent =
  | {
      readonly type: "mcp-gateway.tour.started";
      readonly data: IMcpGatewayEventData<"mcp-gateway.tour.started">;
    }
  | {
      readonly type:
        | "mcp-gateway.tour.step_reached"
        | "mcp-gateway.tour.tool_called"
        | "mcp-gateway.tour.left"
        | "mcp-gateway.tour.finished";
      readonly data: IMcpGatewayEventData<"mcp-gateway.tour.step_reached">;
    };
