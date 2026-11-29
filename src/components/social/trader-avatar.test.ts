// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, expect, it } from "vitest";
import { TraderAvatar } from "./trader-avatar";

afterEach(cleanup);

const photo = "https://example.com/trader.webp";

it.each([photo, "https://api.dicebear.com/9.x/notionists/png?seed=northstar"])(
  "renders a seeded trader's API image without initials (%s)",
  (avatarUrl) => {
    const { container } = render(
      createElement(TraderAvatar, { handle: "northstar", avatarUrl, isDemo: true }),
    );
    expect(container.querySelector("img")?.getAttribute("src")).toBe(avatarUrl);
    expect(container.textContent).toBe("");
  },
);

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

it.each([null, "data:image/png,invalid", "https://user:pass@example.com/trader.webp"])(
  "shows a neutral placeholder for a demo trader without a usable image URL (%s)",
  (avatarUrl) => {
    const { container } = render(
      createElement(TraderAvatar, { handle: "northstar", avatarUrl, isDemo: true }),
    );
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("svg")).not.toBeNull();
    expect(container.textContent).toBe("");
  },
);
