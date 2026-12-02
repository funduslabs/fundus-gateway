import { z } from "zod";

/** zod twin of `ClientConfiguration`: how one MCP client connects to a virtual server. */
const clientConfigurationSchema = z.strictObject({
  configPath: z.string().nullable(),
  config: z.record(z.string(), z.unknown()),
  command: z.string().nullable(),
  installUrl: z.string().nullable(),
});

/** zod twin of `ClientSetupsAttributes`: the MCP URL of a virtual server and the configuration of each client. */
export const clientSetupsAttributesSchema = z.strictObject({
  name: z.string(),
  slug: z.string(),
  mcpUrl: z.url(),
  clients: z.strictObject({
    claude: clientConfigurationSchema,
    cursor: clientConfigurationSchema,
    vscode: clientConfigurationSchema,
    generic: clientConfigurationSchema,
  }),
});
