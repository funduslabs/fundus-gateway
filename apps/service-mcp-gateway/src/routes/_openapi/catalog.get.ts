import { defineHandler, defineRouteMeta } from "nitro";
import { answerNotFound } from "../../http/answerNotFound.ts";

// The OpenAPI components only the operations of the module `catalog` use
// (see `components.get.ts`); zod twins in `src/modules/catalog/schemas/`.
defineRouteMeta({
  openAPI: {
    tags: ["internal"],
    summary: "Carrier of the OpenAPI components of the module catalog; always 404",
    $global: {
      components: {
        schemas: {
          CatalogTool: {
            type: "object",
            required: [
              "toolId",
              "exposedName",
              "name",
              "title",
              "description",
              "descriptionSource",
              "serverId",
              "serverName",
              "usable",
              "reason",
              "connection",
            ],
            properties: {
              toolId: { $ref: "#/components/schemas/Id" },
              exposedName: {
                type: "string",
                description:
                  "The name MCP clients of the virtual server see, `<prefix>__<name>` (ADR 0002 §3).",
              },
              name: { type: "string", description: "The tool's name at its server." },
              title: {
                type: ["string", "null"],
                description: "The display title of the tool's approved definition, if any.",
              },
              description: {
                $ref: "#/components/schemas/LocalizedText",
                description:
                  "The catalog description: the template's text for the tool, else the description of the tool's approved definition, else its server's. A text of the server has one language and stands for both.",
              },
              descriptionSource: {
                type: "string",
                enum: ["template", "server"],
                description: "Whether the description comes from the catalog template or from the server.",
              },
              serverId: {
                $ref: "#/components/schemas/Id",
                description:
                  "The tool's server; the one a personal connection is made for (`POST /v1/connection-authorizations`).",
              },
              serverName: { type: "string", description: "The display name of the tool's server." },
              usable: {
                type: "boolean",
                description:
                  "Whether the caller can call the tool now: `mcp_gateway/tool#admit`, the check of every `tools/call` (ADR 0001 §3).",
              },
              reason: {
                type: ["string", "null"],
                enum: [
                  "stopped",
                  "awaiting_approval",
                  "server_unavailable",
                  "unavailable",
                  "permission_missing",
                  null,
                ],
                description:
                  "Why the caller cannot use it, `null` when usable, in this precedence: `stopped` (an administrator stopped the caller), `awaiting_approval` (the tool's changed definition awaits approval; the catalog shows the approved one), `server_unavailable` (the server's definitions could not be checked for two check intervals, ADR 0002 §4.4), `unavailable` (the tool is stopped), `permission_missing` (no grant to the caller or their teams).",
              },
              connection: {
                type: "string",
                enum: ["not_required", "missing", "connected"],
                description:
                  "Whether the tool needs a personal connection to the target system (`oauth_per_person`) and whether the caller has one.",
              },
            },
          },
          CatalogVirtualServersAttributes: {
            type: "object",
            required: ["name", "slug", "description", "mcpPath", "tools"],
            properties: {
              name: { type: "string" },
              slug: { type: "string", pattern: "^[a-z][a-z0-9-]{0,62}$" },
              description: { type: "string" },
              mcpPath: {
                type: "string",
                pattern: "^/api/mcp-gateway/mcp/[a-z][a-z0-9-]{0,62}$",
                description:
                  "The path MCP clients connect to at the tenant origin, `/api/mcp-gateway/mcp/{slug}`; resolve it against the tenant URL the request went to (the SDK's `mcpUrl`).",
              },
              tools: {
                type: "array",
                items: { $ref: "#/components/schemas/CatalogTool" },
                description:
                  "The approved tools of approved servers it offers, and those whose changed definition awaits approval, by exposed name.",
              },
            },
          },
          CatalogVirtualServers: {
            type: "object",
            required: ["type", "id", "attributes"],
            properties: {
              type: { type: "string", const: "catalog-virtual-servers" },
              id: { $ref: "#/components/schemas/Id" },
              attributes: { $ref: "#/components/schemas/CatalogVirtualServersAttributes" },
            },
          },
          CatalogVirtualServersDocument: {
            type: "object",
            required: ["data"],
            properties: { data: { $ref: "#/components/schemas/CatalogVirtualServers" } },
          },
          ClientConfiguration: {
            type: "object",
            required: ["configPath", "config", "command", "installUrl"],
            properties: {
              configPath: {
                type: ["string", "null"],
                description: "Where the client reads `config` from, when it reads a file.",
              },
              config: {
                type: "object",
                additionalProperties: true,
                description: "The client's configuration of the server, as it goes into `configPath`.",
              },
              command: {
                type: ["string", "null"],
                description: "A shell command that adds the server to the client, when the client has one.",
              },
              installUrl: {
                type: ["string", "null"],
                description:
                  "A link that opens the client and adds the server, when the client supports one.",
              },
            },
          },
          ClientSetupsAttributes: {
            type: "object",
            required: ["name", "slug", "mcpUrl", "clients"],
            properties: {
              name: { type: "string" },
              slug: { type: "string", pattern: "^[a-z][a-z0-9-]{0,62}$" },
              mcpUrl: {
                type: "string",
                format: "uri",
                description:
                  "The URL MCP clients connect to: `/api/mcp-gateway/mcp/{slug}` at the tenant origin the request went to.",
              },
              clients: {
                type: "object",
                required: ["claude", "cursor", "vscode", "generic"],
                properties: {
                  claude: {
                    $ref: "#/components/schemas/ClientConfiguration",
                    description:
                      "Claude Code (`.mcp.json`, `claude mcp add`). Claude Desktop and claude.ai add `mcpUrl` as a custom connector.",
                  },
                  cursor: {
                    $ref: "#/components/schemas/ClientConfiguration",
                    description: "Cursor (`~/.cursor/mcp.json`, install link).",
                  },
                  vscode: {
                    $ref: "#/components/schemas/ClientConfiguration",
                    description: "VS Code (`.vscode/mcp.json`, `code --add-mcp`, install link).",
                  },
                  generic: {
                    $ref: "#/components/schemas/ClientConfiguration",
                    description: "Any other MCP client that reads an `mcpServers` configuration.",
                  },
                },
              },
            },
          },
          ClientSetups: {
            type: "object",
            required: ["type", "id", "attributes"],
            properties: {
              type: { type: "string", const: "client-setups" },
              id: { $ref: "#/components/schemas/Id" },
              attributes: { $ref: "#/components/schemas/ClientSetupsAttributes" },
            },
          },
          ClientSetupsDocument: {
            type: "object",
            required: ["data"],
            properties: { data: { $ref: "#/components/schemas/ClientSetups" } },
          },
          CatalogVirtualServersListDocument: {
            type: "object",
            required: ["data", "links"],
            properties: {
              data: { type: "array", items: { $ref: "#/components/schemas/CatalogVirtualServers" } },
              links: { $ref: "#/components/schemas/ListLinks" },
            },
          },
        },
      },
    },
  },
});

/** Answers like an unknown path: this route only carries the components above. */
export default defineHandler(answerNotFound);
