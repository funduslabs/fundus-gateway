import { RadioGroup, RadioGroupItem, Spinner, Text } from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { useI18n } from "../hooks/useI18n.ts";
import type { IMatchListProps } from "../interfaces/IMatchListProps.ts";

/**
 * The matches of a search to choose one from.
 * @param props What the search found, the chosen subject, and what to call when it changes.
 * @returns The matches, or where the search stands.
 */
export function MatchList({ type, found, value, onChange }: IMatchListProps): ReactElement {
  const i18n = useI18n();
  if (found.isError)
    return (
      <Text tone="muted" role="alert">
        {i18n.fixed("console.subjectPicker.searchFailed")}
      </Text>
    );
  if (found.matches === undefined) return <Spinner label={i18n.t("console.subjectPicker.searching")} />;
  if (found.matches.length === 0)
    return <Text tone="muted">{i18n.fixed("console.subjectPicker.noMatches")}</Text>;
  return (
    <RadioGroup
      aria-label={i18n.t("console.subjectPicker.matches")}
      value={value?.type === type ? value.id : ""}
      onValueChange={(id) => onChange({ type, id })}
    >
      {found.matches.map((match) => (
        <RadioGroupItem
          key={match.id}
          value={match.id}
          label={match.label}
          {...(match.description ? { description: match.description } : {})}
        />
      ))}
    </RadioGroup>
  );
}
