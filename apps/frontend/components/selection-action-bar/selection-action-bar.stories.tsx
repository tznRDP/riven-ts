import { ListChecks, LoaderCircle, Trash } from "lucide-react";
import { expect, fn } from "storybook/test";

import { preview } from "#.storybook/preview.tsx";
import { SelectionActionBar } from "#components/selection-action-bar/selection-action-bar.tsx";

import type { SelectionAction } from "#components/selection-action-bar/selection-action-bar.tsx";

const meta = preview.meta({
  title: "Components / SelectionActionBar",
  component: SelectionActionBar,
  parameters: {
    layout: "fullscreen",
  },
  args: {
    onClear: fn(),
  },
  render: (args) => (
    <div className="relative h-40 w-full">
      <SelectionActionBar {...args} />
    </div>
  ),
});

const actions = [
  { label: "Reset", icon: ListChecks, handleClick: fn() },
  { label: "Retry", icon: LoaderCircle, handleClick: fn() },
  {
    label: "Remove",
    icon: Trash,
    variant: "destructive",
    handleClick: fn(),
  },
] as const satisfies [SelectionAction, ...SelectionAction[]];

export const Default = meta.story({
  args: {
    actions,
    count: 5,
  },
});

export const WithSelectAll = Default.extend({
  args: {
    onSelectAll: fn(),
  },
});

export const NothingSelected = WithSelectAll.extend({
  args: {
    count: 0,
  },
});

NothingSelected.test(
  "Has nothing to act on, but can select everything",
  async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByRole("button", { name: "Retry" })).toBeDisabled();

    await userEvent.click(canvas.getByRole("button", { name: "Select All" }));

    await expect(args.onSelectAll).toHaveBeenCalledOnce();
  },
);

export const Loading = meta.story({
  args: {
    actions,
    count: 5,
    disabled: true,
  },
});
