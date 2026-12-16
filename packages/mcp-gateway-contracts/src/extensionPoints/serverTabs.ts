import { defineExtensionPoint, type IStandardSchema, localizedText, type } from "@fundusstack/module-sdk";
import type { ServerTabMeta } from "../interfaces/ServerTabMeta.ts";
import type { ServerTabsProps } from "../interfaces/ServerTabsProps.ts";

/** The result of a Standard Schema. */
type StandardResult<TOutput> = Awaited<
  ReturnType<IStandardSchema<unknown, TOutput>["~standard"]["validate"]>
>;

/** `meta` with the label of `result`, or the issues of the label. */
function toServerTabMeta(result: StandardResult<ServerTabMeta["label"]>): StandardResult<ServerTabMeta> {
  return result.issues === undefined
    ? { value: { label: result.value } }
    : { issues: result.issues.map((issue) => ({ message: `label: ${issue.message}` })) };
}

/**
 * The `meta` of a tab, `{ label }`, as a Standard Schema of its own around
 * `localizedText` of the module SDK, so the module configuration that
 * offers the extension point bundles no schema library.
 */
const serverTabMetaSchema: IStandardSchema<ServerTabMeta> = {
  "~standard": {
    version: 1,
    vendor: "mcp-gateway",
    validate: (value) => {
      const label =
        typeof value === "object" && value !== null ? (value as { label?: unknown }).label : undefined;
      const result = localizedText["~standard"].validate(label);
      return result instanceof Promise ? result.then(toServerTabMeta) : toServerTabMeta(result);
    },
  },
};

/**
 * Tabs on the page of an MCP server in the console, after the gateway's own
 * tabs: a `component` plugin with its tab label in `meta` and the server's id
 * as props. Any number of modules may add one; without a plugin the page
 * shows only its own tabs.
 *
 * ```ts
 * definePlugin(serverTabs, {
 *   meta: { label: { en: "Costs", de: "Kosten" } },
 *   isEnabled: ({ permissions }) => permissions.has("x-costs.view"),
 *   load: () => import("./CostsTab.tsx").then((file) => file.CostsTab),
 * });
 * ```
 */
export const serverTabs = defineExtensionPoint({
  id: "mcp-gateway.server.tabs",
  version: 1,
  kind: "component",
  isMultiple: true,
  description: "Tabs on the page of an MCP server, after the gateway's own tabs.",
  meta: serverTabMetaSchema,
  props: type<ServerTabsProps>(),
});
