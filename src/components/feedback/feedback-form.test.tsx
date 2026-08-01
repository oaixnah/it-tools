import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { FeedbackForm } from "./feedback-form";

vi.mock("next/script", () => ({
  default: ({ onReady }: { onReady?: () => void }) => {
    onReady?.();
    return null;
  },
}));

describe("FeedbackForm", () => {
  beforeEach(() => {
    Object.defineProperty(navigator, "onLine", {
      configurable: true,
      value: true,
    });
    window.history.replaceState({}, "", "/en/help?tool=json-formatter");
    window.turnstile = {
      render: (_element, options) => {
        options.callback("verified-token");
        return "widget-id";
      },
      reset: vi.fn(),
      remove: vi.fn(),
    };
  });

  it("shows an unavailable state without configuration", () => {
    render(
      <FeedbackForm
        locale="en"
        siteKey=""
        enabled={false}
        appRevision="test"
      />,
    );
    expect(screen.getByText(/temporarily unavailable/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /send feedback/i })).toBeNull();
  });

  it("submits explicit fields with tool context and resets the token", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(
        Response.json(
          { ok: true, reference: "018f4a56-0b88-7d32-8f2f-a1b2c3d4e5f6" },
          { status: 202 },
        ),
      );
    vi.stubGlobal("fetch", fetcher);
    const user = userEvent.setup();
    render(
      <FeedbackForm
        locale="en"
        siteKey="test-site-key"
        enabled
        appRevision="test"
      />,
    );
    await user.type(
      screen.getByLabelText("Feedback"),
      "The output view should remain selected after formatting.",
    );
    await user.click(screen.getByRole("button", { name: "Send feedback" }));
    await waitFor(() => expect(fetcher).toHaveBeenCalledOnce());
    const request = fetcher.mock.calls[0][1] as RequestInit;
    const payload = JSON.parse(String(request.body)) as Record<string, unknown>;
    expect(payload).toMatchObject({
      toolSlug: "json-formatter",
      pagePath: "/en/help",
      turnstileToken: "verified-token",
    });
    expect(window.turnstile?.reset).toHaveBeenCalledWith("widget-id");
    expect(await screen.findByText(/Feedback received/)).toBeInTheDocument();
  });

  it("keeps the current page text in memory while offline", async () => {
    const user = userEvent.setup();
    render(
      <FeedbackForm
        locale="en"
        siteKey="test-site-key"
        enabled
        appRevision="test"
      />,
    );
    const message = screen.getByLabelText("Feedback");
    await user.type(message, "This feedback remains visible during an outage.");
    Object.defineProperty(navigator, "onLine", {
      configurable: true,
      value: false,
    });
    fireEvent(window, new Event("offline"));
    expect(message).toHaveValue(
      "This feedback remains visible during an outage.",
    );
    expect(
      screen.getByRole("button", { name: "Send feedback" }),
    ).toBeDisabled();
  });
});
