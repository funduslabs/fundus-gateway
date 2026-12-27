import { defineModule, definePlugin, platformUrlSources } from "@fundusstack/module-sdk";

/**
 * A module of another product that offers addresses wherever a URL is
 * entered: one to choose, one the fake gateway refuses, and one that is
 * switched off.
 */
export const partnersModule = defineModule({
  slug: "x-partners",
  version: "1.0.0",
  plugins: [
    definePlugin(platformUrlSources, {
      meta: { title: { en: "Partner systems", de: "Partnersysteme" } },
      load: async () => async () => ({
        addresses: [
          {
            name: "Orders",
            description: "The order system in Hamburg",
            url: "https://partners.example.com/orders",
            canBeChosen: true,
          },
          { name: "Payroll", url: "https://partners.example.com/refused", canBeChosen: true },
          { name: "Archive", url: "https://partners.example.com/archive", canBeChosen: false },
        ],
        baseUrls: ["https://partners.example.com"],
      }),
    }),
  ],
});
