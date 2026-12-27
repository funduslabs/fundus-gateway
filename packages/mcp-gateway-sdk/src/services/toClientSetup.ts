import type { IApiError } from "@fundusstack/platform-sdk/api";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { z } from "zod";
import { isRecord } from "./isRecord.ts";
import { jsonApi } from "./jsonApi.ts";
import { uncheckedSchema } from "../schemas/uncheckedSchema.ts";
import type { IClientSetup } from "../interfaces/IClientSetup.ts";

/**
 * A client setup with its id: its name and the slug of its virtual server.
 * Its `mcpUrl` and clients depend on the origin the client calls, so
 * `toClientSetup` compares them with the ones it rebuilds.
 */
const clientSetupSchema: z.ZodType<IClientSetup> = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string().regex(/^[a-z][a-z0-9-]{0,62}$/u),
  mcpUrl: z.string(),
  clients: uncheckedSchema<IClientSetup["clients"]>(),
});

/** Base64 of a text's UTF-8, in browsers too (no `Buffer`). */
function base64Of(text: string): string {
  return btoa(Array.from(new TextEncoder().encode(text), (byte) => String.fromCharCode(byte)).join(""));
}

/**
 * The clients of a setup for the virtual server `slug` at `mcpUrl`,
 * exactly as the gateway builds them.
 */
function clientsOf(slug: string, mcpUrl: string): IClientSetup["clients"] {
  const http = { type: "http", url: mcpUrl };
  const vscodeServer = JSON.stringify({ name: slug, ...http });
  return {
    claude: {
      configPath: ".mcp.json",
      config: { mcpServers: { [slug]: http } },
      command: `claude mcp add --transport http ${slug} '${mcpUrl}'`,
      installUrl: null,
    },
    cursor: {
      configPath: "~/.cursor/mcp.json",
      config: { mcpServers: { [slug]: { url: mcpUrl } } },
      command: null,
      installUrl: `cursor://anysphere.cursor-deeplink/mcp/install?${new URLSearchParams({
        name: slug,
        config: base64Of(JSON.stringify({ url: mcpUrl })),
      })}`,
    },
    vscode: {
      configPath: ".vscode/mcp.json",
      config: { servers: { [slug]: http } },
      command: `code --add-mcp '${vscodeServer}'`,
      installUrl: `vscode:mcp/install?${encodeURIComponent(vscodeServer)}`,
    },
    generic: { configPath: null, config: { mcpServers: { [slug]: http } }, command: null, installUrl: null },
  };
}

/** Whether two JSON values are equal, regardless of the order of object members. */
function sameJson(left: unknown, right: unknown): boolean {
  if (Array.isArray(left) || Array.isArray(right)) {
    return (
      Array.isArray(left) &&
      Array.isArray(right) &&
      left.length === right.length &&
      left.every((value, index) => sameJson(value, right[index]))
    );
  }
  if (isRecord(left) && isRecord(right)) {
    const keys = Object.keys(left);
    return (
      keys.length === Object.keys(right).length &&
      keys.every((key) => key in right && sameJson(left[key], right[key]))
    );
  }
  return left === right;
}

/**
 * Whether a client setup points at the virtual server's MCP path at
 * `origin` and holds exactly the clients that connect to it.
 */
function isConnectable(setup: IClientSetup, origin: string): boolean {
  return (
    setup.mcpUrl === new URL(`/api/mcp-gateway/v1/mcp/${setup.slug}`, origin).href &&
    sameJson(setup.clients, clientsOf(setup.slug, setup.mcpUrl))
  );
}

/**
 * The client setup of a `client-setups` resource object. Its `mcpUrl`
 * must be the virtual server's MCP path at `origin`, the tenant origin the
 * client calls, and its clients exactly the ones that connect to that URL
 * (rebuilt here and compared whole), since a person installs or runs
 * them; anything else is a malformed answer of `operation`.
 *
 * @param value - The resource object as the gateway answered it.
 * @param operation - The operation that read it, for the error.
 * @param origin - The tenant origin the client calls, which `mcpUrl` must be on.
 * @returns The client setup, or `internal` (`502`) for a malformed answer.
 */
export function toClientSetup(
  value: unknown,
  operation: string,
  origin: string,
): IResult<IClientSetup, IApiError> {
  const setup = jsonApi.toResource(value, { operation, type: "client-setups", schema: clientSetupSchema });
  if (!setup.isOk) return setup;
  if (!isConnectable(setup.value, origin)) return err(jsonApi.malformedAnswer(operation));
  return ok(setup.value);
}
