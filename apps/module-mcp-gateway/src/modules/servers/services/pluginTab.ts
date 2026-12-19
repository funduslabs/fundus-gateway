/**
 * The value of the tab of a plugin of `serverTabs`, apart from the gateway's own.
 * @param key The key of the plugin.
 * @returns The value of its tab.
 */
export const pluginTab = (key: string): string => `plugin:${key}`;
