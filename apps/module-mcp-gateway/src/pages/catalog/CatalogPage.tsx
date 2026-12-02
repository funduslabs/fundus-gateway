import { consoleAreas } from "../../console/consoleAreas.ts";
import { ConsolePage } from "../../console/ConsolePage.tsx";
import { PlannedArea } from "../../console/PlannedArea.tsx";

/** `/mcp-gateway/catalog`: the virtual servers and tools a person may use, and how to connect a client. */
export default function CatalogPage() {
  return (
    <ConsolePage area={consoleAreas.catalog} textKey="catalog">
      <PlannedArea icon="book-open" textKey="catalog" />
    </ConsolePage>
  );
}
