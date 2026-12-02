import { consoleAreas } from "../../console/consoleAreas.ts";
import { ConsolePage } from "../../console/ConsolePage.tsx";
import { PlannedArea } from "../../console/PlannedArea.tsx";

/** `/mcp-gateway/servers`: registered servers, approvals and changed tool definitions. */
export default function ServersPage() {
  return (
    <ConsolePage area={consoleAreas.servers} textKey="servers">
      <PlannedArea icon="server" textKey="servers" />
    </ConsolePage>
  );
}
