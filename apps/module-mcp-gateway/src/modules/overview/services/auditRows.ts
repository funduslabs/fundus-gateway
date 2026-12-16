import { screen } from "@testing-library/react";
import { rowsOf } from "./rowsOf.ts";

/**
 * The rows of the audit explorer once it opened.
 * @returns The rows of its calls.
 */
export async function auditRows(): Promise<HTMLElement[]> {
  return rowsOf(await screen.findByRole("table", { name: "Calls through the gateway" }));
}
