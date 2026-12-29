import type { IServer } from "@fundusstack/gateway-sdk";
import {
  Alert,
  Code,
  Fieldset,
  RadioGroup,
  RadioGroupItem,
  Spinner,
  Text,
} from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { useAllServers } from "../hooks/useAllServers.ts";
import { useI18n } from "../hooks/useI18n.ts";
import { useSelectableTools } from "../hooks/useSelectableTools.ts";
import type { ITargetChoiceProps } from "../interfaces/ITargetChoiceProps.ts";
import type { ITargetOption } from "../interfaces/ITargetOption.ts";
import type { ISelectableTools } from "../interfaces/ISelectableTools.ts";

/** Texts of `pages.killSwitches.stop`. */
const STOP = "pages.killSwitches.stop";

/** The approved servers, or the approved tools of the approved servers. */
function optionsOf(
  scope: "server" | "tool",
  servers: readonly IServer[],
  selectable: ISelectableTools,
): ITargetOption[] {
  return scope === "server"
    ? servers
        .filter((server) => server.status === "approved")
        .map((server) => ({ id: server.id, label: server.name, description: <Code>{server.prefix}</Code> }))
    : selectable.servers.flatMap(({ server, tools }) =>
        tools
          .filter((tool) => tool.status === "approved")
          .map((tool) => ({
            id: tool.id,
            label: <Code>{tool.exposedName}</Code>,
            description: server.name,
          })),
      );
}

/**
 * The approved servers, or the tools of the approved servers, to stop one of.
 * @param props The kind of target, the chosen id, what to call when it changes, and the error.
 * @returns The choice, or where reading the targets stands.
 */
export function TargetChoice({ scope, value, onChange, error }: ITargetChoiceProps): ReactElement {
  const i18n = useI18n();
  const servers = useAllServers();
  const selectable = useSelectableTools(servers.data ?? []);
  const legend = i18n.t(`${STOP}.choose_${scope}`);
  if (servers.isError || selectable.isError)
    return (
      <Alert tone="danger" role="alert" title={i18n.fixed(`${STOP}.targetsFailed`)}>
        {i18n.fixed("pages.servers.loadFailedDescription")}
      </Alert>
    );
  if (servers.isPending || selectable.isPending) return <Spinner label={i18n.t(`${STOP}.targetsLoading`)} />;
  const options = optionsOf(scope, servers.data ?? [], selectable);
  return (
    <Fieldset legend={i18n.fixed(`${STOP}.choose_${scope}`)} aria-label={legend} error={error}>
      {options.length === 0 ? (
        <Text tone="muted">{i18n.fixed(`${STOP}.noTargets_${scope}`)}</Text>
      ) : (
        <RadioGroup aria-label={legend} value={value} onValueChange={onChange}>
          {options.map((option) => (
            <RadioGroupItem
              key={option.id}
              value={option.id}
              label={option.label}
              description={option.description}
            />
          ))}
        </RadioGroup>
      )}
    </Fieldset>
  );
}
