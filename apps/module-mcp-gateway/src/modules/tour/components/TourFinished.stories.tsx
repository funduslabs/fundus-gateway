import type { Meta, StoryObj } from "@storybook/react-vite";
import { inDemo } from "../../../../test/fixtures/routeStories.tsx";
import type { ITourControls } from "../interfaces/ITourControls.ts";
import { TourFinished } from "./TourFinished.tsx";

/** Controls that do nothing, for a card on its own. */
const controls: ITourControls = {
  view: "finished",
  position: undefined,
  isSaving: false,
  hasFailed: false,
  hasMoved: false,
  start: () => undefined,
  resume: () => undefined,
  move: () => undefined,
  recordCall: () => undefined,
  leave: () => undefined,
  finish: () => undefined,
  choose: () => undefined,
  close: () => undefined,
  retry: () => undefined,
};

/** The end of the tour with what to do next. */
const meta = {
  title: "Tour/Finished",
  component: TourFinished,
  args: { controls },
  render: (args) => (
    <>
      <TourFinished {...args} />
      <h1>Overview</h1>
    </>
  ),
} satisfies Meta<typeof TourFinished>;

export default meta;

/** The owner of a demo may invite colleagues, and the installation names a contact. */
export const Owner: StoryObj<typeof meta> = {
  parameters: { platform: { permissions: ["mcp-gateway.use", "platform.manage_users"], demoMode: inDemo } },
};

/** A colleague in German, without the right to invite people and without a contact. */
export const ColleagueInGerman: StoryObj<typeof meta> = {
  parameters: { platform: { permissions: ["mcp-gateway.use"], language: "de" } },
};
