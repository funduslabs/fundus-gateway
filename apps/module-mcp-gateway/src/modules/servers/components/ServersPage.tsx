import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { RegisterButton } from "./RegisterButton.tsx";
import { ServerList } from "./ServerList.tsx";
import type { ReactElement } from "react";

/**
 * `/mcp-gateway/servers`: the tenant's registered servers, and where new ones are registered.
 * @returns The page.
 */
export function ServersPage(): ReactElement {
  return (
    <ConsolePage area={consoleAreas.servers} textKey="servers" actions={<RegisterButton />}>
      <ServerList />
    </ConsolePage>
  );
}
