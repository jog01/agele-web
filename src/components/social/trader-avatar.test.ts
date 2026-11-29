// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, expect, it } from "vitest";
import { TraderAvatar } from "./trader-avatar";

afterEach(cleanup);

const photo = "https://example.com/trader.webp";

it("renders a seeded trader's API image without initials", () => {
  const { container } = render(
    createElement(TraderAvatar, { handle: "northstar", avatarUrl: photo, isDemo: true }),
  );
  expect(container.querySelector("img")?.getAttribute("src")).toBe(photo);
  expect(container.textContent).toBe("");
});

it("uses display-name initials for a real trader without a picture", () => {
  const { container } = render(createElement(TraderAvatar, { handle: "orca", displayName: "Orca Prime" }));
  expect(container.querySelector("img")).toBeNull();
  expect(container.textContent).toBe("OP");
});

it("falls back to handle initials after an image error and accepts a replacement URL", () => {
  const { container, rerender } = render(createElement(TraderAvatar, { handle: "orca", avatarUrl: photo }));
  fireEvent.error(container.querySelector("img")!);
  expect(container.querySelector("img")).toBeNull();
  expect(container.textContent).toBe("OR");

  const replacement = "https://example.com/replacement.webp";
  rerender(createElement(TraderAvatar, { handle: "orca", avatarUrl: replacement }));
  expect(container.querySelector("img")?.getAttribute("src")).toBe(replacement);
  expect(container.textContent).toBe("");
});

it.each([null, "https://api.dicebear.com/9.x/notionists/png?seed=northstar"])(
  "shows a neutral placeholder for a demo trader without a real photo (%s)",
  (avatarUrl) => {
    const { container } = render(
      createElement(TraderAvatar, { handle: "northstar", avatarUrl, isDemo: true }),
    );
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("svg")).not.toBeNull();
    expect(container.textContent).toBe("");
  },
);
