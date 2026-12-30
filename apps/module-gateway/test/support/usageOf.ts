import type { IFakeUsageReceiver } from "@fundusstack/module-sdk/fakes";
import { expect } from "@fundusstack/module-sdk/playwright";
import type { Page } from "playwright/test";
import { apiValues } from "../fixtures/constants/apiValues.ts";

/**
 * Every usage event of a flow the open route story reported so far, in order.
 * @param page The test's page, with a route story open.
 * @returns The events.
 */
async function flowEventsOf(page: Page) {
  const events = await page.evaluate(() => [
    ...(Reflect.get(window, "consoleUsage") as IFakeUsageReceiver).events,
  ]);
  return events.filter(({ name }) => name.startsWith("flow_"));
}

/**
 * Expects something of the steps of `flow` the open route story reported,
 * each as its name and, for a refusal, the code: `flow_failed not_found`. It
 * reads them again until it holds, because an event arrives a moment later.
 * @param page The test's page, with a route story open.
 * @param flow The name of the flow.
 * @returns The expectation, to be awaited with its matcher.
 */
export function expectFlow(page: Page, flow: string) {
  return expect.poll(async () => {
    const events = await flowEventsOf(page);
    return events.map(({ name, properties }) => {
      const { flow: of, error_code: code } = properties as { flow?: string; error_code?: string };
      return [of === flow ? name : `${name} of ${of}`, code].filter(Boolean).join(" ");
    });
  });
}

/**
 * Expects something of the steps of all flows the open route story reported,
 * each as its flow and its name: `take_tour flow_started`.
 * @param page The test's page, with a route story open.
 * @returns The expectation, to be awaited with its matcher.
 */
export function expectFlows(page: Page) {
  return expect.poll(async () => {
    const events = await flowEventsOf(page);
    return events.map(({ name, properties }) => {
      const { flow, error_code: code } = properties as { flow?: string; error_code?: string };
      return [flow, name, code].filter(Boolean).join(" ");
    });
  });
}

/**
 * Expects that the reported events name nothing the gateway answered or the
 * person entered: no names, no ids, no free text.
 * @param page The test's page, with a route story open.
 * @param entered What the test entered.
 */
export async function expectAnonymousUsage(page: Page, entered: readonly string[] = []): Promise<void> {
  const events = await flowEventsOf(page);
  expect(events.length).toBeGreaterThan(0);
  const allowed = ["product", "flow", "duration_ms", "error_code"];
  for (const { properties } of events)
    expect(Object.keys(properties).filter((name) => !allowed.includes(name))).toEqual([]);
  const text = JSON.stringify(events.map(({ properties }) => properties));
  expect([...apiValues, ...entered].filter((value) => text.includes(value))).toEqual([]);
  expect(text).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-/u);
}
