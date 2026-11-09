import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AutomationApiKeys } from "./automation-api-keys";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock("sonner", () => ({ toast }));

const keyId = "00000000-0000-4000-8000-000000000001";

function writeResponse(keys: object[] = []) {
  return Response.json({
    schemaVersion: 1,
    ok: true,
    access: "write",
    limits: { maximumKeys: 10, runsPerHour: 60 },
    keys,
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("AutomationApiKeys", () => {
  it("explains the Pro boundary without hiding the free local formatter", async () => {
    render(
      <AutomationApiKeys
        locale="en"
        plan="free"
        recentlyVerified
        online
        fetcher={
          vi.fn(async () =>
            Response.json({
              schemaVersion: 1,
              ok: true,
              access: "none",
              limits: { maximumKeys: 0, runsPerHour: 0 },
              keys: [],
            }),
          ) as unknown as typeof fetch
        }
      />,
    );
    expect(
      await screen.findByText(/local JSON Formatter remains fully available/u),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Learn about Pro" }),
    ).toHaveAttribute("href", "/en/pro");
  });

  it("shows a newly generated key once and refreshes safe metadata", async () => {
    const user = userEvent.setup();
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(writeResponse())
      .mockResolvedValueOnce(Response.json({ ok: true }, { status: 201 }))
      .mockResolvedValueOnce(
        writeResponse([
          {
            id: keyId,
            name: "CI formatter",
            displayPrefix: "itt_v1_00000000…",
            createdAt: 1_000,
            expiresAt: Date.now() + 60_000,
            lastUsedAt: null,
          },
        ]),
      );
    vi.spyOn(crypto, "randomUUID")
      .mockReturnValueOnce(keyId)
      .mockReturnValueOnce("00000000-0000-4000-8000-000000000002");
    render(
      <AutomationApiKeys
        locale="en"
        plan="pro"
        recentlyVerified
        online
        fetcher={fetcher as unknown as typeof fetch}
      />,
    );
    await user.type(await screen.findByLabelText("Key name"), "CI formatter");
    await user.click(screen.getByRole("button", { name: "Create API key" }));
    const token = await screen.findByLabelText("New API key");
    expect(token.textContent).toMatch(/^itt_v1_/u);
    expect(await screen.findByText("itt_v1_00000000…")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Copy" }));
    expect(await navigator.clipboard.readText()).toBe(token.textContent);
    expect(toast.success).toHaveBeenCalledWith("Copied to clipboard");
    const createBody = JSON.parse(String(fetcher.mock.calls[1]?.[1]?.body));
    expect(createBody).toMatchObject({ keyId, name: "CI formatter" });
    expect(createBody.secret).toHaveLength(43);
    await user.click(screen.getByRole("button", { name: "I saved it" }));
    expect(screen.queryByLabelText("New API key")).not.toBeInTheDocument();
  });

  it("disables key mutation outside the recent-authentication window", async () => {
    render(
      <AutomationApiKeys
        locale="en"
        plan="pro"
        recentlyVerified={false}
        online
        fetcher={vi.fn(async () => writeResponse()) as unknown as typeof fetch}
      />,
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Create API key" }),
      ).toBeDisabled(),
    );
    expect(
      screen.getByText(/within the last ten minutes/u),
    ).toBeInTheDocument();
  });

  it("keeps existing keys revocable after write entitlement ends", async () => {
    const user = userEvent.setup();
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          schemaVersion: 1,
          ok: true,
          access: "none",
          limits: { maximumKeys: 0, runsPerHour: 0 },
          keys: [
            {
              id: keyId,
              name: "Old deployment",
              displayPrefix: "itt_v1_00000000…",
              createdAt: 1_000,
              expiresAt: Date.now() + 60_000,
              lastUsedAt: null,
            },
          ],
        }),
      )
      .mockResolvedValueOnce(Response.json({ ok: true }, { status: 202 }))
      .mockResolvedValueOnce(
        Response.json({
          schemaVersion: 1,
          ok: true,
          access: "none",
          limits: { maximumKeys: 0, runsPerHour: 0 },
          keys: [],
        }),
      );
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(
      <AutomationApiKeys
        locale="en"
        plan="pro"
        recentlyVerified
        online
        fetcher={fetcher as unknown as typeof fetch}
      />,
    );
    expect(await screen.findByText("Old deployment")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Learn about Pro" })).toBeNull();
    expect(screen.queryByLabelText("Key name")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Revoke" }));
    expect(fetcher.mock.calls[1]?.[0]).toBe(`/api/account/api-keys/${keyId}`);
    expect(await screen.findByText("No API keys yet.")).toBeInTheDocument();
  });
});
