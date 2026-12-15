import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { FeedbackForm } from "./feedback-form";

const enabledConfiguration = {
  enabled: true,
  provider: "turnstile-upstash-resend",
  siteKey: "test-site-key",
  reason: null,
} as const;

const unavailableConfiguration = {
  enabled: false,
  provider: null,
  siteKey: "",
  reason: "configuration-unavailable",
} as const;

const scriptState = vi.hoisted(() => ({ fail: false }));

vi.mock("next/script", () => ({
  default: ({
    onReady,
    onError,
  }: {
    onReady?: () => void;
    onError?: () => void;
  }) => {
    if (scriptState.fail) onError?.();
    else onReady?.();
    return null;
  },
}));

describe("FeedbackForm", () => {
  beforeEach(() => {
    scriptState.fail = false;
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
        configuration={unavailableConfiguration}
        appRevision="test"
      />,
    );
    expect(screen.getByText(/temporarily unavailable/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /send feedback/i })).toBeNull();
  });

  it("explains the mainland provider boundary without naming global delivery services", () => {
    render(
      <FeedbackForm
        locale="en"
        configuration={{
          enabled: false,
          provider: null,
          siteKey: "",
          reason: "provider-unavailable-in-region",
        }}
        appRevision="test"
      />,
    );
    expect(screen.getByText(/mainland China providers/i)).toBeInTheDocument();
    expect(screen.getByText(/never forwarded/i)).toBeInTheDocument();
    expect(screen.queryByText(/Resend|Turnstile|Upstash/i)).toBeNull();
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
        configuration={enabledConfiguration}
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
        configuration={enabledConfiguration}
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

  it("explains a failed verification load and retries it", async () => {
    scriptState.fail = true;
    delete window.turnstile;
    const user = userEvent.setup();
    render(
      <FeedbackForm
        locale="en"
        configuration={enabledConfiguration}
        appRevision="test"
      />,
    );

    expect(
      screen.getByText(/Verification could not load/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Send feedback" }),
    ).toBeDisabled();

    scriptState.fail = false;
    window.turnstile = {
      render: (_element, options) => {
        options.callback("verified-token");
        return "widget-id";
      },
      reset: vi.fn(),
      remove: vi.fn(),
    };
    await user.click(
      screen.getByRole("button", { name: "Retry verification" }),
    );

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Send feedback" }),
      ).toBeEnabled(),
    );
    expect(
      screen.queryByText(/Verification could not load/i),
    ).not.toBeInTheDocument();
  });
});
