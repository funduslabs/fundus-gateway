import { serverTabs, type IServerTabsProps } from "@fundusstack/mcp-gateway-contracts/extension-points";
import { defineModule, definePlugin } from "@fundusstack/module-sdk";

/** A tab of another module: what it renders with the server's id. */
function CostsTab({ serverId }: IServerTabsProps) {
  return <p>{`Costs of ${serverId}`}</p>;
}

/** A module of another product that adds a tab to the page of a server, for holders of `x-costs.view`. */
export const costsModule = defineModule({
  slug: "x-costs",
  version: "1.0.0",
  plugins: [
    definePlugin(serverTabs, {
      meta: { label: { en: "Costs", de: "Kosten" } },
      isEnabled: ({ permissions: granted }) => granted.has("x-costs.view"),
      load: async () => CostsTab,
    }),
  ],
});
