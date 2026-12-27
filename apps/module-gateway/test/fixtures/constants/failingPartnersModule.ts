import { defineModule, definePlugin, platformUrlSources } from "@fundusstack/module-sdk";

/** A module whose addresses cannot be loaded. */
export const failingPartnersModule = defineModule({
  slug: "x-partners",
  version: "1.0.0",
  plugins: [
    definePlugin(platformUrlSources, {
      meta: { title: { en: "Partner systems", de: "Partnersysteme" } },
      load: async () => async () => {
        throw new Error("The addresses cannot be loaded.");
      },
    }),
  ],
});
