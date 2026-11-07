import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { KeyPairResult } from "@/lib/tools/key-pair/types";
import { chooseSelectOption } from "@/test/select";
import { KeyPairWorkbench } from "./key-pair-workbench";

const hooks = vi.hoisted(() => ({ output: "" }));

vi.mock(
  "@/components/layout/tool-workspace-provider",
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import("@/components/layout/tool-workspace-provider")
      >();
    return {
      ...actual,
      useToolTextOutput: (value: string) => {
        hooks.output = value;
      },
    };
  },
);

const privateMarker = "PRIVATE_KEY_MARKER_81c4";
const result: KeyPairResult = {
  publicKey: {
    jwk: { kty: "EC", crv: "P-256", x: "public-x", y: "public-y" },
    jwkText: JSON.stringify({
      kty: "EC",
      crv: "P-256",
      x: "public-x",
      y: "public-y",
    }),
    pem: "-----BEGIN PUBLIC KEY-----\nPUBLIC\n-----END PUBLIC KEY-----\n",
    der: Uint8Array.from([1, 2, 3]),
  },
  privateKey: {
    jwk: {
      kty: "EC",
      crv: "P-256",
      x: "public-x",
      y: "public-y",
      d: privateMarker,
    },
    jwkText: JSON.stringify({
      kty: "EC",
      crv: "P-256",
      x: "public-x",
      y: "public-y",
      d: privateMarker,
    }),
    pem: `-----BEGIN PRIVATE KEY-----\n${privateMarker}\n-----END PRIVATE KEY-----\n`,
    der: Uint8Array.from([4, 5, 6]),
  },
  report: {
    keyType: "EC",
    purpose: "ecdsa",
    sourceFormat: "generated",
    curve: "P-256",
    publicUsages: ["verify"],
    privateUsages: ["sign"],
    extractable: true,
    thumbprint: "thumbprint-value",
  },
  publicText: '{"kty":"EC","x":"public-x"}',
};

beforeEach(() => {
  hooks.output = "";
  vi.restoreAllMocks();
});

describe("KeyPairWorkbench", () => {
  it("generates with safe defaults and exposes only public material to handoff", async () => {
    const user = userEvent.setup();
    const generate = vi.fn(async () => ({ ok: true as const, value: result }));
    render(<KeyPairWorkbench locale="en" generate={generate} />);

    await user.click(screen.getByRole("button", { name: "Generate key pair" }));

    expect(generate).toHaveBeenCalledWith({
      purpose: "ecdsa",
      rsaKeySize: 3072,
      hash: "SHA-256",
      curve: "P-256",
    });
    await expect(screen.findByText("thumbprint-value")).resolves.toBeVisible();
    expect(screen.getByLabelText("Public key JWK")).toHaveValue(
      result.publicKey.jwkText,
    );
    expect(screen.queryByLabelText("Private key JWK")).toBeNull();
    expect(hooks.output).toBe(result.publicText);
    expect(hooks.output).not.toContain(privateMarker);

    await user.click(
      screen.getByRole("button", { name: "Reveal private key" }),
    );
    expect(
      (screen.getByLabelText("Private key JWK") as HTMLTextAreaElement).value,
    ).toContain(privateMarker);
    await user.click(screen.getByRole("button", { name: "Hide private key" }));
    expect(screen.queryByLabelText("Private key JWK")).toBeNull();
  });

  it("imports pasted material without registering it as workspace output", async () => {
    const user = userEvent.setup();
    const importKey = vi.fn(async () => ({ ok: true as const, value: result }));
    render(<KeyPairWorkbench locale="en" importKey={importKey} />);

    await chooseSelectOption(user, "Operation", "Import and inspect");
    await user.type(screen.getByLabelText("JWK or PEM key"), privateMarker);
    expect(hooks.output).toBe("");
    await user.click(
      screen.getByRole("button", { name: "Import and inspect" }),
    );

    expect(importKey).toHaveBeenCalledWith(
      expect.objectContaining({
        purpose: "ecdsa",
        curve: "P-256",
        source: { kind: "text", text: privateMarker },
      }),
    );
    await waitFor(() => expect(hooks.output).toBe(result.publicText));
    expect(hooks.output).not.toContain(privateMarker);
  });

  it("downloads private material only after explicit reveal and clears it", async () => {
    const user = userEvent.setup();
    const generate = vi.fn(async () => ({ ok: true as const, value: result }));
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:key");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
      () => undefined,
    );
    render(<KeyPairWorkbench locale="en" generate={generate} />);

    await user.click(screen.getByRole("button", { name: "Generate key pair" }));
    expect(
      screen.getAllByRole("button", { name: "Download JWK" }),
    ).toHaveLength(1);
    await user.click(
      screen.getByRole("button", { name: "Reveal private key" }),
    );
    expect(
      screen.getAllByRole("button", { name: "Download JWK" }),
    ).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.queryByText("thumbprint-value")).toBeNull();
    expect(hooks.output).toBe("");
  });
});
