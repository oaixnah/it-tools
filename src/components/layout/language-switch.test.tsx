import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getDictionary } from "@/lib/i18n/dictionaries";
import { LanguageSwitch } from "./language-switch";

const { pathname, navigate } = vi.hoisted(() => ({
  pathname: { value: "/zh/help" },
  navigate: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => pathname.value,
}));

vi.mock("./offline-link", () => ({
  usePwaNavigation: () => navigate,
}));

describe("LanguageSwitch", () => {
  beforeEach(() => {
    pathname.value = "/zh/help";
    navigate.mockReset();
    window.history.replaceState({}, "", "/zh/help?tool=json-formatter#details");
  });

  it("preserves search parameters and the fragment when switching locale", async () => {
    const user = userEvent.setup();
    const dictionary = getDictionary("zh");
    render(<LanguageSwitch locale="zh" dictionary={dictionary} />);

    await user.click(
      screen.getByRole("button", { name: dictionary.header.language }),
    );

    expect(navigate).toHaveBeenCalledWith(
      "/en/help?tool=json-formatter#details",
    );
    expect(document.cookie).toContain("it-tools-locale=en");
  });

  it("shows the target locale badge for each current locale", () => {
    const { rerender } = render(
      <LanguageSwitch locale="zh" dictionary={getDictionary("zh")} />,
    );

    expect(screen.getByRole("button")).toHaveTextContent("EN");

    rerender(<LanguageSwitch locale="en" dictionary={getDictionary("en")} />);

    expect(screen.getByRole("button")).toHaveTextContent("中");
  });
});
