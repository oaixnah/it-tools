import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TeamSpaces } from "./team-spaces";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock("sonner", () => ({ toast }));

const teamId = "00000000-0000-4000-8000-000000000001";
const accountId = "00000000-0000-4000-8000-000000000002";
const inviteId = "00000000-0000-4000-8000-000000000003";
const inviteToken = `itv_v1_${inviteId}_${"A".repeat(43)}`;

function listResponse(
  teams: Array<Record<string, unknown>> = [],
  canCreate = false,
) {
  return Response.json({
    schemaVersion: 1,
    ok: true,
    canCreate,
    limits: {
      maximumOwnedSpaces: 3,
      maximumMembers: 25,
      maximumPendingInvites: 25,
    },
    teams,
  });
}

function ownerTeam() {
  return {
    id: teamId,
    name: "Platform",
    role: "owner",
    access: "write",
    createdAt: Date.now(),
    members: [
      {
        accountId,
        role: "owner",
        joinedAt: Date.now(),
        current: true,
      },
    ],
    invites: [],
    audit: [],
  };
}

describe("TeamSpaces", () => {
  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  it("loads an invite from the URL fragment, clears it, and waits for confirmation", async () => {
    window.history.replaceState(
      null,
      "",
      `/en/account#team-invite=${encodeURIComponent(inviteToken)}`,
    );
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(listResponse())
      .mockResolvedValueOnce(Response.json({ ok: true }))
      .mockResolvedValueOnce(
        listResponse([{ ...ownerTeam(), role: "member" }]),
      );
    const user = userEvent.setup();
    render(
      <TeamSpaces locale="en" recentlyVerified online fetcher={fetcher} />,
    );
    expect(await screen.findByLabelText("One-time invite token")).toHaveValue(
      inviteToken,
    );
    expect(window.location.hash).toBe("");
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/submitted only after you confirm/i)).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Join team" }));
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(3));
    expect(fetcher.mock.calls[1]?.[0]).toBe("/api/account/team-invites/redeem");
    expect(String(fetcher.mock.calls[1]?.[1]?.body)).toContain(inviteToken);
  });

  it("creates a one-time invite link without persisting or receiving it back", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(listResponse([ownerTeam()], true))
      .mockResolvedValueOnce(
        Response.json({ ok: true, inviteId, reference: crypto.randomUUID() }),
      )
      .mockResolvedValueOnce(listResponse([ownerTeam()], true));
    const user = userEvent.setup();
    render(
      <TeamSpaces locale="en" recentlyVerified online fetcher={fetcher} />,
    );
    expect(await screen.findByText("Platform")).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Create one-time invite" }),
    );
    const oneTime = await screen.findByLabelText("Shown once on this page");
    expect((oneTime as HTMLInputElement).value).toContain(
      "#team-invite=itv_v1_",
    );
    await user.click(screen.getByRole("button", { name: "Copy invite link" }));
    expect(await navigator.clipboard.readText()).toBe(
      (oneTime as HTMLInputElement).value,
    );
    expect(toast.success).toHaveBeenCalledWith("Copied to clipboard");
    const requestBody = String(fetcher.mock.calls[1]?.[1]?.body);
    expect(requestBody).toContain('"secret"');
    expect(requestBody).not.toContain("#team-invite=");
  });

  it("keeps Team creation gated while allowing Free accounts to redeem invites", async () => {
    const fetcher = vi.fn().mockResolvedValue(listResponse());
    render(
      <TeamSpaces locale="en" recentlyVerified online fetcher={fetcher} />,
    );
    expect(
      await screen.findByText(/requires active Team access/i),
    ).toBeVisible();
    expect(screen.queryByLabelText("Team name")).not.toBeInTheDocument();
    expect(screen.getByLabelText("One-time invite token")).toBeEnabled();
  });
});
