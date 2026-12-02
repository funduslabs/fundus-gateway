import { consoleAreas } from "../../console/consoleAreas.ts";
import { ConsolePage } from "../../console/ConsolePage.tsx";
import { PlannedArea } from "../../console/PlannedArea.tsx";

/** `/mcp-gateway/connections`: the person's own connections to target systems, with revocation. */
export default function ConnectionsPage() {
  return (
    <ConsolePage area={consoleAreas.connections} textKey="connections">
      <PlannedArea icon="plug" textKey="connections" />
    </ConsolePage>
  );
}
