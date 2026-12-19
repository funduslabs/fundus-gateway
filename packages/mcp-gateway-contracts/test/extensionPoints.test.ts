import { definePlugin, type IMetaInputOf, type IPropsOf } from "@fundusstack/module-sdk";
import { describe, expect, expectTypeOf, it } from "vitest";
import {
  serverTabs,
  type IServerTabMeta,
  type IServerTabsProps,
} from "@fundusstack/mcp-gateway-contracts/extension-points";
import { SLUG } from "@fundusstack/mcp-gateway-contracts";

/** Validates `meta` with the schema of the extension point, as the host does. */
const validate = (meta: unknown) => serverTabs.meta["~standard"].validate(meta);

describe("serverTabs", () => {
  it("is the component extension point mcp-gateway.server.tabs for any number of plugins", () => {
    expect(serverTabs).toMatchObject({
      id: `${SLUG}.server.tabs`,
      version: 1,
      kind: "component",
      isMultiple: true,
    });
  });

  it("passes the server's id to every tab and takes its label", () => {
    expectTypeOf<IPropsOf<typeof serverTabs>>().toEqualTypeOf<IServerTabsProps>();
    expectTypeOf<IServerTabsProps>().toEqualTypeOf<{ readonly serverId: string }>();
    expectTypeOf<IMetaInputOf<typeof serverTabs>>().toEqualTypeOf<IServerTabMeta>();
  });

  it("takes a label in every language and refuses a plugin without one", async () => {
    expect(await validate({ label: { en: "Costs", de: "Kosten" } })).toEqual({
      value: { label: { en: "Costs", de: "Kosten" } },
    });
    expect(await validate({ label: { en: "Costs" } })).toHaveProperty("issues");
    expect(await validate({})).toHaveProperty("issues");
  });

  it("types the plugins of other modules", () => {
    const plugin = definePlugin(serverTabs, {
      meta: { label: { en: "Costs", de: "Kosten" } },
      load:
        async () =>
        ({ serverId }: IServerTabsProps) =>
          serverId,
    });

    expect(plugin.extensionPoint).toBe(serverTabs);
  });
});
