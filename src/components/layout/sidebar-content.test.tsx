import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getDictionary } from "@/lib/i18n/dictionaries";
import { SidebarContent } from "./sidebar-content";

const { pathname } = vi.hoisted(() => ({ pathname: { value: "/en" } }));
const storage = new Map<string, string>();

vi.mock("next/navigation", () => ({ usePathname: () => pathname.value }));
vi.mock("./offline-link", () => ({
  OfflineLink: ({ href, children, ...props }: React.ComponentProps<"a">) => (
    <a href={String(href)} {...props}>
      {children}
    </a>
  ),
}));

describe("SidebarContent", () => {
  beforeEach(() => {
    pathname.value = "/en";
    storage.clear();
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
        removeItem: (key: string) => storage.delete(key),
      },
    });
  });

  it("keeps one category expanded and remembers a home selection", async () => {
    const user = userEvent.setup();
    render(<SidebarContent locale="en" dictionary={getDictionary("en")} />);

    const data = screen.getByRole("button", { name: /Data & conversion/ });
    const text = screen.getByRole("button", { name: /Text & code/ });
    expect(data).toHaveAttribute("aria-expanded", "false");
    await user.click(data);
    expect(data).toHaveAttribute("aria-expanded", "true");
    await user.click(text);
    expect(data).toHaveAttribute("aria-expanded", "false");
    expect(text).toHaveAttribute("aria-expanded", "true");
    expect(window.localStorage.getItem("it-tools-sidebar-category")).toBe(
      "text-code",
    );
  });

  it("opens the active tool category and keeps a compact rail short", () => {
    pathname.value = "/en/tools/json-formatter";
    const view = render(
      <SidebarContent locale="en" dictionary={getDictionary("en")} />,
    );
    expect(
      screen.getByRole("button", { name: /Data & conversion/ }),
    ).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: "JSON Formatter" })).toBeVisible();

    view.rerender(
      <SidebarContent locale="en" dictionary={getDictionary("en")} collapsed />,
    );
    expect(screen.getAllByRole("link")).toHaveLength(4);
    expect(screen.queryByText("YAML Formatter")).not.toBeInTheDocument();
  });

  it("links the expanded navigation to workflows and marks the route active", () => {
    pathname.value = "/en/workflows";
    render(<SidebarContent locale="en" dictionary={getDictionary("en")} />);

    const workflows = screen.getByRole("link", { name: "Saved workflows" });
    expect(workflows).toHaveAttribute("href", "/en/workflows");
    expect(workflows).toHaveClass("bg-sidebar-accent");
  });

  it("makes the Pro value path discoverable without expanding the compact rail", () => {
    pathname.value = "/en/pro";
    const view = render(
      <SidebarContent locale="en" dictionary={getDictionary("en")} />,
    );

    const plans = screen.getByRole("link", { name: "Pro plans" });
    expect(plans).toHaveAttribute("href", "/en/pro");
    expect(plans).toHaveClass("bg-sidebar-accent");

    view.rerender(
      <SidebarContent locale="en" dictionary={getDictionary("en")} collapsed />,
    );
    expect(
      screen.queryByRole("link", { name: "Pro plans" }),
    ).not.toBeInTheDocument();
  });

  it("labels primary navigation and only links rendered category panels", async () => {
    const user = userEvent.setup();
    render(<SidebarContent locale="en" dictionary={getDictionary("en")} />);

    expect(
      screen.getByRole("navigation", { name: "Primary navigation" }),
    ).toBeInTheDocument();
    const category = screen.getByRole("button", {
      name: /Data & conversion/,
    });
    expect(category).not.toHaveAttribute("aria-controls");
    await user.click(category);
    expect(category).toHaveAttribute(
      "aria-controls",
      "sidebar-category-data-conversion",
    );
  });
});
