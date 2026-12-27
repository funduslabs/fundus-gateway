/** What the person asked the tour's card for, besides the steps of a running tour. */
export interface ITourCardState {
  /** Nothing, the tour, the choice of a focus or the end of the tour. */
  readonly asked: "none" | "tour" | "choice" | "finished";
  /** Whether the person has moved in the tour since the page was loaded. */
  readonly hasMoved: boolean;
  /** Shows something else, and lets the focus follow. */
  readonly show: (next: ITourCardState["asked"]) => void;
  /** Closes the card and gives the focus to the heading of the page. */
  readonly close: () => void;
}
