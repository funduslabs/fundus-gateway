import { usePlatform } from "@fundusstack/module-sdk";
import {
  Button,
  EmptyState,
  NavigationIcon,
  SegmentedControl,
  SegmentedControlItem,
  Text,
} from "@fundusstack/module-sdk/components";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { type ReactElement, useState } from "react";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useRefreshOnFocus } from "../../../hooks/useRefreshOnFocus.ts";
import { OVERVIEW } from "../constants/OVERVIEW.ts";
import { OVERVIEW_PERIODS } from "../constants/OVERVIEW_PERIODS.ts";
import type { IOverviewCard } from "../interfaces/IOverviewCard.ts";
import type { IOverviewPeriod } from "../interfaces/IOverviewPeriod.ts";
import type { IOverviewRange } from "../interfaces/IOverviewRange.ts";
import { overviewPeriodOf } from "../services/overviewPeriodOf.ts";
import { overviewRangeOf } from "../services/overviewRangeOf.ts";
import { overviewSearchOf } from "../services/overviewSearchOf.ts";
import { visibleOverviewCards } from "../services/visibleOverviewCards.ts";
import { DeniedCard } from "./DeniedCard.tsx";
import { OpenButton } from "./OpenButton.tsx";
import { PendingCard } from "./PendingCard.tsx";
import { StoppedCard } from "./StoppedCard.tsx";
import { UsageCard } from "./UsageCard.tsx";
import { WouldBeDeniedCard } from "./WouldBeDeniedCard.tsx";

/**
 * `/gateway`: the start page answers the questions about the agents'
 * access instead of offering menus: what was blocked, which systems are
 * called through which virtual servers, what waits for the viewer, what
 * enforcement would block and whether anything is stopped. Each answer
 * links to its filtered detail view; a viewer sees only the cards their
 * permissions answer, and anyone else the way to the catalog.
 * @returns The page.
 */
export function OverviewPage(): ReactElement {
  return (
    <ConsolePage area={consoleAreas.overview} textKey="overview">
      <OverviewPageQuestions />
    </ConsolePage>
  );
}

/** The cards the viewer may see with the period they count, or the way to the catalog. */
function OverviewPageQuestions() {
  const { permissions: granted } = usePlatform();
  const navigate = useNavigate();
  const path = useConsolePath();
  const period = overviewPeriodOf(useSearch({ strict: false }));
  // The counted period ends when it is chosen or refreshed, so the answers' queries stay the same while they are shown.
  const [now, setNow] = useState(() => Date.now());
  // A call is no event, so the counts move up to now when the viewer comes back to the page.
  useRefreshOnFocus(() => setNow(Date.now()));
  const range = overviewRangeOf(period, now);
  const cards = visibleOverviewCards(granted);
  if (cards.length === 0) return <OverviewPageEmpty />;
  const counted = cards.some((card) => card === "denied" || card === "usage" || card === "wouldBeDenied");
  const setPeriod = (next: IOverviewPeriod) => {
    setNow(Date.now());
    void navigate({ to: path(consoleAreas.overview), search: overviewSearchOf(next), replace: true });
  };
  return (
    <>
      {counted ? (
        <OverviewPagePeriod
          period={period}
          range={range}
          onPeriod={setPeriod}
          onRefresh={() => setNow(Date.now())}
        />
      ) : null}
      {cards.map((card) => (
        <OverviewPageCard key={card} card={card} period={period} range={range} />
      ))}
    </>
  );
}

/** The way to the catalog, for anyone without a question to answer. */
function OverviewPageEmpty() {
  const i18n = useI18n();
  const path = useConsolePath();
  return (
    <EmptyState
      icon={<NavigationIcon name="layout-dashboard" />}
      title={i18n.fixed(`${OVERVIEW}.emptyTitle`)}
      description={i18n.fixed(`${OVERVIEW}.emptyDescription`)}
      actions={
        <OpenButton to={path(consoleAreas.catalog)}>{i18n.fixed(`${OVERVIEW}.openCatalog`)}</OpenButton>
      }
    />
  );
}

/** The choice of the counted period, and until when it is counted. */
function OverviewPagePeriod({
  period,
  range,
  onPeriod,
  onRefresh,
}: {
  readonly period: IOverviewPeriod;
  readonly range: IOverviewRange;
  readonly onPeriod: (period: IOverviewPeriod) => void;
  readonly onRefresh: () => void;
}) {
  const i18n = useI18n();
  return (
    <>
      <SegmentedControl
        className="self-start"
        aria-label={i18n.t(`${OVERVIEW}.period`)}
        value={period}
        onValueChange={(value) => {
          const next = OVERVIEW_PERIODS.find((option) => option === value);
          if (next !== undefined) onPeriod(next);
        }}
      >
        {OVERVIEW_PERIODS.map((option) => (
          <SegmentedControlItem key={option} value={option}>
            {i18n.fixed(`pages.audit.filters.ranges.${option}`)}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
      <Text tone="muted">
        {i18n.t(`${OVERVIEW}.until`, {
          time: i18n.formatDate(range.to, { dateStyle: "medium", timeStyle: "medium" }),
        })}{" "}
        <Button variant="secondary" size="sm" onClick={onRefresh}>
          {i18n.fixed(`${OVERVIEW}.refresh`)}
        </Button>
      </Text>
    </>
  );
}

/** One card of the overview. */
function OverviewPageCard({
  card,
  period,
  range,
}: {
  readonly card: IOverviewCard;
  readonly period: IOverviewPeriod;
  readonly range: IOverviewRange;
}) {
  if (card === "denied") return <DeniedCard period={period} range={range} />;
  if (card === "usage") return <UsageCard period={period} range={range} />;
  if (card === "pending") return <PendingCard />;
  if (card === "wouldBeDenied") return <WouldBeDeniedCard period={period} range={range} />;
  return <StoppedCard />;
}
