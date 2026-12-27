import { strictEqual } from "node:assert/strict";
import { Given } from "@cucumber/cucumber";
import { interpolate, requireLastExchange } from "@fundusstack/testing-sdk/steps";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { callThroughProxy } from "../../support/http/callThroughProxy.ts";

Given(
  "{string} created the virtual server {string} with every tool of {string}",
  async function (this: GatewayWorld, principal: string, slug: string, server: string) {
    const toolIds: string[] = [];
    let path: string | undefined = `/v1/servers/${interpolate(server, this.values)}/tools?page[size]=200`;
    while (path !== undefined) {
      await callThroughProxy(this, { name: principal, method: "GET", path });
      const listed = requireLastExchange(this).response;
      strictEqual(
        listed.status,
        200,
        `Listing the tools of ${server} answered ${listed.status}: ${listed.text}`,
      );
      const page = listed.json as { data: { id: string }[]; links?: { next?: string | null } };
      toolIds.push(...page.data.map(({ id }) => id));
      // `links.next` is relative to the tenant origin (`/api/<slug>/…`); the proxy step takes the path below it.
      const next = page.links?.next;
      const nextUrl = typeof next === "string" ? new URL(next, "http://tenant.invalid") : undefined;
      path =
        nextUrl === undefined ? undefined : nextUrl.pathname.replace(/^\/api\/[^/]+/, "") + nextUrl.search;
    }
    await callThroughProxy(this, {
      name: principal,
      method: "POST",
      path: "/v1/virtual-servers",
      body: JSON.stringify({
        data: {
          type: "virtual-servers",
          attributes: { name: `The ${slug} tools`, slug, tools: toolIds.map((toolId) => ({ toolId })) },
        },
      }),
    });
    const { response } = requireLastExchange(this);
    strictEqual(response.status, 201, `Creating ${slug} answered ${response.status}: ${response.text}`);
  },
);
