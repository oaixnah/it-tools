import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { executeEncoding } from "@/lib/tools/encoding/transform";
import type {
  EncodingRequest,
  EncodingResponse,
} from "@/lib/tools/encoding/types";
import type {
  JoseVerificationRequest,
  JoseVerificationResult,
} from "@/lib/tools/jws-verification/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { chooseSelectOption } from "@/test/select";
import {
  JoseInspector,
  normalizeJoseResult,
} from "./jose-inspector/jose-inspector";
import { PunycodeConverter } from "./punycode-converter/punycode-converter";

const executor: ToolExecutor<EncodingRequest, EncodingResponse> = {
  async execute(input) {
    return executeEncoding(input);
  },
};

describe("milestone 11 tools", () => {
  it("normalizes legacy inspection snapshots as verification not requested", () => {
    const restored = normalizeJoseResult({
      kind: "jose",
      verified: false,
      signatures: [{ index: 0, signatureBytes: 32, empty: false }],
    });

    expect(restored?.verification).toMatchObject({
      status: "not-requested",
      attempted: 0,
      valid: 0,
      invalid: 0,
      unresolved: 0,
    });
    expect(restored?.signatures[0]?.verification.status).toBe("not-requested");
    expect(restored).not.toHaveProperty("verified");
  });

  it("round-trips domains and accepts text files", async () => {
    const user = userEvent.setup();
    render(<PunycodeConverter locale="en" executor={executor} />);

    const input = screen.getByLabelText("Domain or label");
    await user.clear(input);
    await user.type(input, "bücher.example");
    await user.click(screen.getByRole("button", { name: "Encode" }));
    expect(screen.getByLabelText("Output")).toHaveValue(
      "xn--bcher-kva.example",
    );
    expect(screen.getByText("bücher", { exact: true })).toBeVisible();

    await chooseSelectOption(user, "Operation", "Decode");
    await user.upload(
      screen.getByLabelText("Choose input file"),
      new File(["xn--6qq79v.example"], "domain.txt", { type: "text/plain" }),
    );
    await user.click(screen.getByRole("button", { name: "Decode" }));
    expect(screen.getByLabelText("Output")).toHaveValue("你好.example");
  });

  it("inspects JWT claims and keeps the verification warning visible", async () => {
    const user = userEvent.setup();
    render(<JoseInspector locale="en" executor={executor} />);

    expect(
      screen.getByText(
        /verification runs only with a key you explicitly provide/i,
      ),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Inspect" }));
    expect(await screen.findByText("Structure passed")).toBeVisible();
    expect(screen.getByText("JWS")).toBeVisible();
    expect(screen.getByText("JWT Claims")).toBeVisible();
    expect(screen.getByText('"123"')).toBeVisible();
    expect(screen.getByRole("button", { name: "Copy report" })).toBeEnabled();
    expect(
      screen.getByRole("button", { name: "Download report" }),
    ).toBeEnabled();
    expect(
      screen.getByRole("region", { name: "JWS verification" }),
    ).toBeVisible();
  });

  it("keeps JWS verification explicit and reports each signature", async () => {
    const verificationExecutor: ToolExecutor<
      JoseVerificationRequest,
      JoseVerificationResult
    > = {
      async execute(input) {
        const inspected = executeEncoding({
          kind: "jose-inspect",
          text: input.source,
          referenceTimeSeconds: input.referenceTimeSeconds,
        });
        if (!inspected.ok || inspected.value.kind !== "jose") {
          return {
            ok: false,
            error: { code: "INVALID_INPUT", message: "Invalid JOSE" },
          };
        }
        const report = {
          ...inspected.value,
          signatures: inspected.value.signatures.map((signature) => ({
            ...signature,
            verification: {
              status: "valid" as const,
              keyType: "oct" as const,
              message:
                "The cryptographic signature is valid for the supplied key.",
            },
          })),
          verification: {
            status: "complete" as const,
            attempted: 1,
            valid: 1,
            invalid: 0,
            unresolved: 0,
          },
        };
        return {
          ok: true,
          value: { report, reportJson: JSON.stringify(report) },
        };
      },
    };
    const user = userEvent.setup();
    render(
      <JoseInspector
        locale="en"
        executor={executor}
        verificationExecutor={verificationExecutor}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Inspect" }));
    await user.click(await screen.findByLabelText("Verification key"));
    await user.paste(
      JSON.stringify({
        kty: "oct",
        k: "c2VjcmV0",
        key_ops: ["verify"],
      }),
    );
    expect(
      screen.queryByText(/Cryptographic verification summary/i),
    ).toBeNull();
    await user.click(screen.getByRole("button", { name: "Verify signatures" }));
    expect(
      await screen.findByText("Cryptographic verification summary"),
    ).toBeVisible();
    expect(
      screen.getByText(/1 valid · 0 invalid · 0 unresolved/i),
    ).toBeVisible();
  });

  it("reports recognizable JOSE structure errors instead of discarding the report", async () => {
    const user = userEvent.setup();
    render(<JoseInspector locale="en" executor={executor} />);
    const input = screen.getByLabelText("JWT / JWS / JWE");
    await user.clear(input);
    await user.type(input, "eyJhbGciOiJIUzI1NiJ9.e30.");
    await user.click(screen.getByRole("button", { name: "Inspect" }));
    expect(await screen.findByText("Structure issues")).toBeVisible();
    expect(screen.getByText(/must contain a signature value/i)).toBeVisible();
  });

  it("exposes cancellation while an inspection is pending", async () => {
    const pending: ToolExecutor<EncodingRequest, EncodingResponse> = {
      execute(_input, options) {
        return new Promise((resolve) => {
          options?.signal?.addEventListener("abort", () =>
            resolve({
              ok: false,
              error: { code: "CANCELLED", message: "Cancelled" },
            }),
          );
        });
      },
    };
    const user = userEvent.setup();
    render(<JoseInspector locale="en" executor={pending} />);
    await user.click(screen.getByRole("button", { name: "Inspect" }));
    const cancel = screen.getByRole("button", { name: "Cancel" });
    expect(cancel).toBeVisible();
    await user.click(cancel);
    expect(
      screen.queryByRole("button", { name: "Cancel" }),
    ).not.toBeInTheDocument();
  });
});
