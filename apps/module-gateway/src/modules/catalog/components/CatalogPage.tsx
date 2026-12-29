import { Alert, Button, EmptyState, NavigationIcon } from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { hasSeveralPages } from "../../../services/hasSeveralPages.ts";
import { useCatalogPages } from "../hooks/useCatalogPages.ts";
import type { ICatalogPages } from "../interfaces/ICatalogPages.ts";
import { CatalogFilters } from "./CatalogFilters.tsx";
import { CatalogTable } from "./CatalogTable.tsx";

/** Texts of `pages.catalog`. */
const LIST = "pages.catalog";

/**
 * `/gateway/catalog`: the virtual servers and tools a person may use, and how to connect a client.
 * @returns The page.
 */
export function CatalogPage(): ReactElement {
  return (
    <ConsolePage area={consoleAreas.catalog} textKey="catalog">
      <CatalogList />
    </ConsolePage>
  );
}

/**
 * The virtual servers of the catalog by name, a page at a time, with a
 * search over their names, descriptions and tools. Only the tools the person
 * can use now are shown unless they ask for the others too (default-deny):
 * those come with why not and what to do.
 */
function CatalogList() {
  const i18n = useI18n();
  const pages = useCatalogPages();
  const { catalog, cursors, isEmpty, query } = pages;
  const page = catalog.data;
  if (isEmpty && query === "" && pages.isShowingEverything) {
    return (
      <EmptyState
        icon={<NavigationIcon name="book-open" />}
        title={i18n.fixed(`${LIST}.emptyTitle`)}
        description={i18n.fixed(`${LIST}.emptyDescription`)}
      />
    );
  }
  return (
    <>
      <CatalogFilters pages={pages} />
      <CatalogResults pages={pages} />
      {hasSeveralPages(cursors, page?.after) ? <Pager pages={pages} /> : null}
    </>
  );
}

/** The table of the current page, that nothing is usable yet, or why the catalog cannot be read. */
function CatalogResults({ pages }: { readonly pages: ICatalogPages }) {
  const { catalog } = pages;
  if (catalog.isError) return <LoadFailed retry={() => void catalog.refetch()} />;
  if (pages.isEmpty && pages.query === "")
    return <NothingUsable showEverything={() => pages.showEverything(true)} />;
  return (
    <CatalogTable
      rows={catalog.data?.items ?? []}
      isLoading={catalog.isPending || pages.skipTo !== undefined}
    />
  );
}

/** The catalog could not be read; "Try again". */
function LoadFailed({ retry }: { readonly retry: () => void }) {
  const i18n = useI18n();
  return (
    <Alert
      tone="danger"
      role="alert"
      title={i18n.fixed(`${LIST}.loadFailedTitle`)}
      actions={
        <Button variant="secondary" onClick={retry}>
          {i18n.fixed(`${LIST}.retry`)}
        </Button>
      }
    >
      {i18n.fixed(`${LIST}.loadFailedDescription`)}
    </Alert>
  );
}

/** Nothing the person can use yet, and the way to see what exists. */
function NothingUsable({ showEverything }: { readonly showEverything: () => void }) {
  const i18n = useI18n();
  return (
    <EmptyState
      icon={<NavigationIcon name="book-open" />}
      title={i18n.fixed(`${LIST}.nothingUsableTitle`)}
      description={i18n.fixed(`${LIST}.nothingUsableDescription`)}
      actions={
        <Button variant="secondary" onClick={showEverything}>
          {i18n.fixed(`${LIST}.showEverythingAction`)}
        </Button>
      }
    />
  );
}

/** "Previous page" and "Next page". */
function Pager({ pages }: { readonly pages: ICatalogPages }) {
  const i18n = useI18n();
  const next = pages.catalog.data?.after;
  return (
    <nav aria-label={i18n.t(`${LIST}.pages`)}>
      <Button
        variant="secondary"
        disabled={pages.cursors.length === 1}
        onClick={() => pages.setCursors((current) => current.slice(0, -1))}
      >
        {i18n.fixed(`${LIST}.previousPage`)}
      </Button>{" "}
      <Button
        variant="secondary"
        disabled={next === undefined}
        onClick={() => pages.setCursors((current) => [...current, next])}
      >
        {i18n.fixed(`${LIST}.nextPage`)}
      </Button>
    </nav>
  );
}
