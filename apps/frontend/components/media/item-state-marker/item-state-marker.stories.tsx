import { MediaItemState } from "@repo/util-plugin-sdk/dto/enums/media-item-state.enum";

import { startCase } from "es-toolkit";
import { expect } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";
import { ItemStateMarker } from "#components/media/item-state-marker/item-state-marker.tsx";

const meta = preview.meta({
  title: "Media / ItemStateMarker",
  component: ItemStateMarker,
  argTypes: {
    state: {
      control: "select",
      options: MediaItemState.options,
    },
  },
  args: {
    state: "completed",
  },
});

export const Completed = meta.story();

Completed.test("Names the state for screen readers", async ({ canvas }) => {
  await expect(await canvas.findByText("Completed")).toBeInTheDocument();
});

export const PartiallyCompleted = meta.story({
  args: {
    state: "partially_completed",
  },
});

PartiallyCompleted.test(
  "Shows the state's name on hover",
  async ({ canvas }) => {
    await expect(
      await canvas.findByTitle("Partially Completed"),
    ).toBeInTheDocument();
  },
);

export const Failed = meta.story({
  args: {
    state: "failed",
  },
});

export const AllStates = meta.story({
  render() {
    return (
      <div className="flex flex-wrap gap-3">
        {MediaItemState.options.map((state) => (
          <ItemStateMarker key={state} state={state} />
        ))}
      </div>
    );
  },
});

AllStates.test("Has a marker for every state", async ({ canvas }) => {
  for (const state of MediaItemState.options) {
    await expect(
      await canvas.findByTitle(startCase(state)),
    ).toBeInTheDocument();
  }
});

// The look picked as "Dark glass" in the theme menu
export const AllStatesDarkGlass = meta.story({
  render() {
    return (
      <div data-poster-icons="glass" className="flex flex-wrap gap-3">
        {MediaItemState.options.map((state) => (
          <ItemStateMarker key={state} state={state} />
        ))}
      </div>
    );
  },
});

AllStatesDarkGlass.test(
  "Has a dark glass marker for every state",
  async ({ canvas }) => {
    for (const state of MediaItemState.options) {
      await expect(
        await canvas.findByTitle(startCase(state)),
      ).toBeInTheDocument();
    }
  },
);
