import type { IServer } from "@fundusstack/mcp-gateway-sdk";
import { Alert, Code, Fieldset, RadioGroup, RadioGroupItem, Spinner, Text } from "@fundusstack/ui";
import type { ReactNode } from "react";
import { useAllServers } from "../hooks/useAllServers.ts";
import { useI18n } from "../hooks/useI18n.ts";
import { useSelectableTools } from "../hooks/useSelectableTools.ts";
import type { ITargetChoiceProps } from "../interfaces/ITargetChoiceProps.ts";
import type { SelectableTools } from "../interfaces/SelectableTools.ts";

/** Texts of `pages.killSwitches.stop`. */
const STOP = "pages.killSwitches.stop";

/** A server or tool to choose. */
interface ITargetOption {
  /** Its id. */
  readonly id: string;
  /** Its name. */
  readonly label: ReactNode;
  /** The prefix of a server, the server of a tool. */
  readonly description: ReactNode;
}

/** The approved servers, or the approved tools of the approved servers. */
function optionsOf(
  scope: "server" | "tool",
  servers: readonly IServer[],
  selectable: SelectableTools,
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
export function TargetChoice({ scope, value, onChange, error }: ITargetChoiceProps) {
  const i18n = useI18n();
  const servers = useAllServers();
  const selectable = useSelectableTools(servers.data ?? []);
  const legend = i18n.t(`${STOP}.choose_${scope}`);
  if (servers.isError || selectable.isError)
    return (
      <Alert tone="danger" role="alert" title={i18n.t(`${STOP}.targetsFailed`)}>
        {i18n.t("pages.servers.loadFailedDescription")}
      </Alert>
    );
  if (servers.isPending || selectable.isPending) return <Spinner label={i18n.t(`${STOP}.targetsLoading`)} />;
  const options = optionsOf(scope, servers.data ?? [], selectable);
  return (
    <Fieldset legend={legend} aria-label={legend} error={error}>
      {options.length === 0 ? (
        <Text tone="muted">{i18n.t(`${STOP}.noTargets_${scope}`)}</Text>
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
