import { type AnyRoute, createRootRoute } from "@tanstack/react-router";
import type { ReactNode } from "react";

/**
 * The only route of the router that a page's story renders in
 * (`ConsoleTestProvider`): every path renders `component`, so links work and
 * no path is ever not found.
 * @param component The component that renders the story's page.
 * @returns The root route of the story's router.
 */
export function storyRootRoute(component: () => ReactNode): AnyRoute {
  return createRootRoute({ component, notFoundComponent: component });
}
