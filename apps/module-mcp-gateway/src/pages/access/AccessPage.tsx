import { consoleAreas } from "../../console/consoleAreas.ts";
import { ConsolePage } from "../../console/ConsolePage.tsx";
import { PlannedArea } from "../../console/PlannedArea.tsx";

/** `/mcp-gateway/access`: tool permissions, observe mode and kill switches. */
export default function AccessPage() {
  return (
    <ConsolePage area={consoleAreas.access} textKey="access">
      <PlannedArea icon="shield-check" textKey="access" />
    </ConsolePage>
  );
}
