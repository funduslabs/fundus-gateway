import { usePlatform } from "@fundusstack/module-sdk";
import {
  Button,
  EmptyState,
  NavigationIcon,
  SegmentedControl,
  SegmentedControlItem,
  Text,
} from "@fundusstack/ui";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useRefreshOnFocus } from "../../../hooks/useRefreshOnFocus.ts";
import { OpenButton } from "./AuditLink.tsx";
import { DeniedCard } from "./DeniedCard.tsx";
import { visibleOverviewCards } from "../services/overviewCards.ts";
import {
  type OverviewPeriod,
  overviewPeriodOf,
  overviewPeriods,
  overviewRangeOf,
  overviewSearchOf,
} from "../services/overviewPeriod.ts";
import { PendingCard } from "./PendingCard.tsx";
import { OVERVIEW } from "./QuestionCard.tsx";
import { StoppedCard } from "./StoppedCard.tsx";
import { UsageCard } from "./UsageCard.tsx";
import { WouldBeDeniedCard } from "./WouldBeDeniedCard.tsx";
import { useI18n } from "../../../providers/i18n.tsx";

/**
 * `/mcp-gateway`: the start page answers the questions about the agents'
 * access instead of offering menus: what was blocked, which systems are
 * called through which virtual servers, what waits for the viewer, what
 * enforcement would block and whether anything is stopped. Each answer
 * links to its filtered detail view; a viewer sees only the cards their
 * permissions answer, and anyone else the way to the catalog.
 */
export default function OverviewPage() {
  return (
    <ConsolePage area={consoleAreas.overview} textKey="overview">
      <Questions />
    </ConsolePage>
  );
}

function Questions() {
  const i18n = useI18n();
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
  if (cards.length === 0) {
    return (
      <EmptyState
        icon={<NavigationIcon name="layout-dashboard" />}
        title={i18n.t(`${OVERVIEW}.emptyTitle`)}
        description={i18n.t(`${OVERVIEW}.emptyDescription`)}
        actions={<OpenButton to={path(consoleAreas.catalog)}>{i18n.t(`${OVERVIEW}.openCatalog`)}</OpenButton>}
      />
    );
  }
  const counted = cards.some((card) => card === "denied" || card === "usage" || card === "wouldBeDenied");
  const setPeriod = (next: OverviewPeriod) => {
    setNow(Date.now());
    void navigate({ to: path(consoleAreas.overview), search: overviewSearchOf(next), replace: true });
  };
  return (
    <>
      {counted ? (
        <>
          <SegmentedControl
            aria-label={i18n.t(`${OVERVIEW}.period`)}
            value={period}
            onValueChange={(value) => setPeriod(value as OverviewPeriod)}
          >
            {overviewPeriods.map((option) => (
              <SegmentedControlItem key={option} value={option}>
                {i18n.t(`pages.audit.filters.ranges.${option}`)}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
          <Text tone="muted">
            {i18n.t(`${OVERVIEW}.until`, {
              time: i18n.formatDate(range.to, { dateStyle: "medium", timeStyle: "medium" }),
            })}{" "}
            <Button variant="secondary" size="sm" onClick={() => setNow(Date.now())}>
              {i18n.t(`${OVERVIEW}.refresh`)}
            </Button>
          </Text>
        </>
      ) : null}
      {cards.map((card) => {
        if (card === "denied") return <DeniedCard key={card} period={period} range={range} />;
        if (card === "usage") return <UsageCard key={card} period={period} range={range} />;
        if (card === "pending") return <PendingCard key={card} />;
        if (card === "wouldBeDenied") return <WouldBeDeniedCard key={card} period={period} range={range} />;
        return <StoppedCard key={card} />;
      })}
    </>
  );
}
