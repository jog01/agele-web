// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { Dialog } from "@/components/ui/dialog";
import { OrderPresetSettings } from "./order-preset-settings";

afterEach(cleanup);

it("discards canceled edits when a retained dialog opens again", async () => {
  const onSave = vi.fn();
  const settings = (open: boolean) =>
    createElement(
      Dialog,
      { open },
      createElement(OrderPresetSettings, {
        presets: { buy: ["10", "100", "500", "1000"], sell: ["25", "50", "75", "100"] },
        instant: false,
        live: false,
        slippage: 0.5,
        onSave,
      }),
    );
  const { rerender } = render(settings(true));
  fireEvent.change(screen.getByLabelText("Buy preset 1"), { target: { value: "99" } });
  fireEvent.click(screen.getByLabelText("Instant buy"));
  rerender(settings(false));
  await waitFor(() => expect(screen.queryByLabelText("Buy preset 1")).toBeNull());
  rerender(settings(true));
  expect((screen.getByLabelText("Buy preset 1") as HTMLInputElement).value).toBe("10");
  expect((screen.getByLabelText("Instant buy") as HTMLInputElement).checked).toBe(false);
  expect(onSave).not.toHaveBeenCalled();
});
