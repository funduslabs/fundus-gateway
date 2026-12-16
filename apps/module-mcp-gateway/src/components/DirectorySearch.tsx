import { useServiceAccounts, useTeams, useUsers } from "@fundusstack/platform-sdk/react";
import { Field, Input, NavigationIcon } from "@fundusstack/ui";
import { useDeferredValue, useState } from "react";
import { useI18n } from "../hooks/useI18n.ts";
import type { ISubjectChoiceProps } from "../interfaces/ISubjectChoiceProps.ts";
import type { Subject } from "../interfaces/Subject.ts";
import { MatchList } from "./MatchList.tsx";

/** The directory search needs at least two characters (`filter[search]`). */
const MIN_SEARCH = 2;

/** At most this many matches are offered; the search narrows them. */
const MAX_MATCHES = 20;

/**
 * Searches the directory for subjects of one kind and offers the matches.
 * @param props The kind of subject, the chosen subject, and what to call when it changes.
 * @returns The search field and its matches.
 */
export function DirectorySearch({ type, value, onChange }: ISubjectChoiceProps) {
  const i18n = useI18n();
  const [search, setSearch] = useState("");
  const query = useDeferredValue(search.trim());
  return (
    <>
      <Field
        label={i18n.t(`console.subjectPicker.search_${type}`)}
        description={i18n.t("console.subjectPicker.searchDescription", { count: MIN_SEARCH })}
      >
        <Input
          type="search"
          value={search}
          maxLength={100}
          autoComplete="off"
          onChange={(event) => {
            setSearch(event.target.value);
            // A new search drops the choice, so nobody is chosen who is no longer shown.
            onChange(undefined);
          }}
          leading={<NavigationIcon name="search" />}
        />
      </Field>
      {query.length < MIN_SEARCH ? null : (
        <DirectorySearchMatches type={type} query={query} value={value} onChange={onChange} />
      )}
    </>
  );
}

/** The matches of a search of the directory, for the subject's kind. */
function DirectorySearchMatches({ type, ...props }: MatchesProps & Pick<ISubjectChoiceProps, "type">) {
  return type === "user" ? (
    <UserMatches {...props} />
  ) : type === "team" ? (
    <TeamMatches {...props} />
  ) : (
    <ServiceAccountMatches {...props} />
  );
}

/** The search, the chosen subject, and what to call when it changes. */
interface MatchesProps {
  /** The search, at least `MIN_SEARCH` characters. */
  readonly query: string;
  /** The chosen subject. */
  readonly value: Subject | undefined;
  /** Called with the chosen subject. */
  readonly onChange: (subject: Subject | undefined) => void;
}

function UserMatches({ query, ...props }: MatchesProps) {
  const users = useUsers({ filter: { search: query, status: ["active"] }, pageSize: MAX_MATCHES });
  const items = users.data?.pages[0]?.items;
  return (
    <MatchList
      type="user"
      found={{
        isError: users.isError,
        matches: items?.map((user) => ({
          id: user.id,
          label: user.displayName ?? user.email ?? user.id,
          description: user.email,
        })),
      }}
      {...props}
    />
  );
}

function TeamMatches({ query, ...props }: MatchesProps) {
  const teams = useTeams({ filter: { search: query }, pageSize: MAX_MATCHES });
  const items = teams.data?.pages[0]?.items;
  return (
    <MatchList
      type="team"
      found={{
        isError: teams.isError,
        matches: items?.map((team) => ({
          id: team.id,
          label: team.name ?? team.id,
          description: team.description,
        })),
      }}
      {...props}
    />
  );
}

function ServiceAccountMatches({ query, ...props }: MatchesProps) {
  const accounts = useServiceAccounts({
    filter: { search: query, status: ["active"] },
    pageSize: MAX_MATCHES,
  });
  const items = accounts.data?.pages[0]?.items;
  return (
    <MatchList
      type="service_account"
      found={{
        isError: accounts.isError,
        matches: items?.map((account) => ({
          id: account.id,
          label: account.name ?? account.id,
          description: account.description,
        })),
      }}
      {...props}
    />
  );
}
