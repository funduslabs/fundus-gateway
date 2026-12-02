import { consoleAreas } from "../../console/consoleAreas.ts";
import { ConsolePage } from "../../console/ConsolePage.tsx";
import { PlannedArea } from "../../console/PlannedArea.tsx";

/** `/mcp-gateway/audit`: the pseudonymised audit log, its export and re-identification. */
export default function AuditPage() {
  return (
    <ConsolePage area={consoleAreas.audit} textKey="audit">
      <PlannedArea icon="scroll-text" textKey="audit" />
    </ConsolePage>
  );
}
