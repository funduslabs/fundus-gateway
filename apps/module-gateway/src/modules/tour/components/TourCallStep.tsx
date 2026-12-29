import type { ICatalogVirtualServer } from "@fundusstack/gateway-sdk";
import { Button, Spinner, Text } from "@fundusstack/module-sdk/components";
import { Link as RouterLink } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useExampleCall } from "../hooks/useExampleCall.ts";
import { useExampleTool } from "../hooks/useExampleTool.ts";
import { useOwnClientCall } from "../hooks/useOwnClientCall.ts";
import type { ITourPartProps } from "../interfaces/ITourPartProps.ts";
import { TourCallOutcome } from "./TourCallOutcome.tsx";

/** Texts of `tour.steps.call`. */
const CALL = "tour.steps.call";

/**
 * The step in which the person makes a tool call of their own: with an
 * MCP client by its setup page, whose call the tour notices in the audit
 * log, or from the browser.
 * @param props The tour, at this step.
 * @returns The text, both ways and what came of the call, or that the example cannot be loaded.
 */
export function TourCallStep({ controls }: ITourPartProps): ReactElement {
  const i18n = useI18n();
  const example = useExampleTool();
  if (example.isPending) return <Spinner label={i18n.t("console.loading")} />;
  if (example.data === undefined)
    return <ExampleUnavailable isRetrying={example.isFetching} onRetry={() => void example.refetch()} />;
  return (
    <>
      <Text>{i18n.fixed(`${CALL}.${example.data === null ? "changed" : "text"}`)}</Text>
      <TourCallWays controls={controls} example={example.data} />
    </>
  );
}

/** The catalog could not be read, so neither way can be offered; "Try again". */
function ExampleUnavailable({
  isRetrying,
  onRetry,
}: {
  readonly isRetrying: boolean;
  readonly onRetry: () => void;
}) {
  const i18n = useI18n();
  return (
    <>
      <Text role="alert">{i18n.fixed(`${CALL}.unavailable`)}</Text>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" isLoading={isRetrying} onClick={onRetry}>
          {i18n.fixed("tour.retry")}
        </Button>
      </div>
    </>
  );
}

/** Both ways to a call, and what came of it. Without the example, only a client's call is noticed. */
function TourCallWays({
  controls,
  example,
}: ITourPartProps & { readonly example: ICatalogVirtualServer | null }) {
  const i18n = useI18n();
  const path = useConsolePath();
  const call = useExampleCall();
  const made = controls.position?.call ?? "none";
  const canNotice = useOwnClientCall(made === "none", () => controls.recordCall("client"));
  function handleCall(mcpPath: string) {
    call.mutate(mcpPath, {
      onSuccess: ({ kind }) => {
        if (kind === "answered" && made === "none") controls.recordCall("browser");
      },
    });
  }
  return (
    <>
      {example === null ? null : (
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="secondary">
            <RouterLink to={path(consoleAreas.catalog, example.id)}>{i18n.fixed(`${CALL}.setUp`)}</RouterLink>
          </Button>
          <Button variant="secondary" isLoading={call.isPending} onClick={() => handleCall(example.mcpPath)}>
            {i18n.fixed(`${CALL}.inBrowser`)}
          </Button>
        </div>
      )}
      <TourCallOutcome
        canNotice={canNotice}
        made={made}
        answer={call.isError ? { kind: "failed" } : call.data}
      />
    </>
  );
}
