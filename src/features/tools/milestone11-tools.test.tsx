import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { executeEncoding } from "@/lib/tools/encoding/transform";
import type {
  EncodingRequest,
  EncodingResponse,
} from "@/lib/tools/encoding/types";
import type {
  JoseVerificationRequest,
  JoseVerificationResult,
} from "@/lib/tools/jws-verification/types";
import type {
  JoseSigningRequest,
  JoseSigningResult,
} from "@/lib/tools/jws-signing/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { chooseSelectOption } from "@/test/select";
import {
  JoseInspector,
  normalizeJoseResult,
} from "./jose-inspector/jose-inspector";
import { PunycodeConverter } from "./punycode-converter/punycode-converter";

vi.mock("@/components/ui/code-editor", () => ({
  CodeEditor: ({
    value,
    onChange,
    ariaLabelledBy,
    historyControls,
  }: {
    value: string;
    onChange?: (value: string) => void;
    ariaLabelledBy: string;
    historyControls?: { label: string };
  }) => (
    <textarea
      value={value}
      onChange={(event) => onChange?.(event.target.value)}
      aria-labelledby={ariaLabelledBy}
      data-history-controls={historyControls?.label}
    />
  ),
}));

const executor: ToolExecutor<EncodingRequest, EncodingResponse> = {
  async execute(input) {
    return executeEncoding(input);
  },
};

const history = vi.hoisted(() => ({
  recordSuccess: vi.fn(async () => undefined),
}));
vi.mock("@/components/layout/tool-history-provider", () => ({
  useToolExecutionHistory: () => ({
    recordSuccess: history.recordSuccess,
    registerRestore: vi.fn(() => () => undefined),
  }),
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  history.recordSuccess.mockClear();
});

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
    expect(input).toHaveAttribute("data-history-controls", "Edit history");
    await user.clear(input);
    await user.type(input, "bücher.example");
    await user.click(screen.getByRole("button", { name: "Encode" }));
    expect(screen.getByLabelText("Output")).toHaveValue(
      "xn--bcher-kva.example",
    );
    expect(screen.getByLabelText("Output")).not.toHaveAttribute(
      "data-history-controls",
    );
    expect(screen.getByText("bücher", { exact: true })).toBeVisible();

    await chooseSelectOption(user, "Operation", "Decode");
    await user.upload(
      screen.getByLabelText("Choose input file"),
      new File(["xn--6qq79v.example"], "domain.txt", { type: "text/plain" }),
    );
    await user.click(screen.getByRole("button", { name: "Replace field" }));
    await user.click(screen.getByRole("button", { name: "Decode" }));
    expect(screen.getByLabelText("Output")).toHaveValue("你好.example");
  });

  it("keeps an unedited Punycode file import out of history", async () => {
    const user = userEvent.setup();
    render(<PunycodeConverter locale="en" executor={executor} />);
    await user.type(screen.getByLabelText("Domain or label"), "existing.test");
    const file = new File(["xn--6qq79v.example"], "private.idn", {
      type: "text/plain",
    });
    await user.upload(screen.getByLabelText("Choose input file"), file);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByLabelText("Domain or label")).toHaveValue(
      "existing.test",
    );
    await user.upload(screen.getByLabelText("Choose input file"), file);
    await user.click(screen.getByRole("button", { name: "Replace field" }));
    await chooseSelectOption(user, "Operation", "Decode");
    await user.click(screen.getByRole("button", { name: "Decode" }));
    expect(screen.getByLabelText("Output")).toHaveValue("你好.example");
    expect(history.recordSuccess).not.toHaveBeenCalled();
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

  it("keeps an unedited JOSE token import out of history", async () => {
    const user = userEvent.setup();
    render(<JoseInspector locale="en" executor={executor} />);
    const token = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJwcml2YXRlIn0.c2lnbmF0dXJl";
    await user.upload(
      screen.getByLabelText("Choose token file"),
      new File([token], "private.jwt", { type: "application/jwt" }),
    );
    await user.click(screen.getByRole("button", { name: "Replace field" }));
    await user.click(screen.getByRole("button", { name: "Inspect" }));
    expect(await screen.findByText("Structure passed")).toBeVisible();
    expect(history.recordSuccess).not.toHaveBeenCalled();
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

  it("generates a JWS, self-verifies it, and loads the inspector", async () => {
    const generated =
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjMifQ.c2lnbmF0dXJl";
    const inspected = executeEncoding({
      kind: "jose-inspect",
      text: generated,
      referenceTimeSeconds: 1_700_000_000,
    });
    if (!inspected.ok || inspected.value.kind !== "jose") {
      throw new Error("Could not create the JWS fixture.");
    }
    const report = {
      ...inspected.value,
      signatures: inspected.value.signatures.map((signature) => ({
        ...signature,
        verification: { status: "valid" as const, keyType: "oct" as const },
      })),
      verification: {
        status: "complete" as const,
        attempted: 1,
        valid: 1,
        invalid: 0,
        unresolved: 0,
      },
    };
    let captured: JoseSigningRequest | undefined;
    const signingExecutor: ToolExecutor<JoseSigningRequest, JoseSigningResult> =
      {
        async execute(input) {
          captured = input;
          return {
            ok: true,
            value: {
              serialized: generated,
              serialization: "compact",
              algorithm: "HS256",
              detached: false,
              unencodedPayload: false,
              payloadByteLength: 13,
              key: { keyType: "oct", sourceFormat: "jwk" },
              warnings: [],
              report,
              reportJson: JSON.stringify(report),
            },
          };
        },
      };
    const user = userEvent.setup();
    render(
      <JoseInspector
        locale="en"
        executor={executor}
        signingExecutor={signingExecutor}
      />,
    );

    await chooseSelectOption(user, "JOSE operation", "Generate JWS");
    expect(
      screen.getByRole("region", { name: "JWS generation" }),
    ).toBeVisible();
    await user.click(screen.getByLabelText("Signing key"));
    await user.paste(
      JSON.stringify({
        kty: "oct",
        k: "c2VjcmV0c2VjcmV0c2VjcmV0c2VjcmV0c2VjcmV0c2VjcmV0",
        key_ops: ["sign"],
      }),
    );
    await user.click(
      screen.getByRole("button", { name: "Generate and self-verify" }),
    );

    expect(await screen.findByLabelText("JWT / JWS / JWE")).toHaveValue(
      generated,
    );
    expect(
      screen.getByText("Cryptographic verification summary"),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Copy JWS" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Download JWS" })).toBeEnabled();
    expect(captured).toMatchObject({
      algorithm: "HS256",
      serialization: "compact",
      payload: { kind: "text" },
      key: { kind: "text" },
      protectedHeader: { typ: "JWT" },
    });

    await chooseSelectOption(user, "JOSE operation", "Generate JWS");
    expect(
      (screen.getByLabelText("Signing key") as HTMLTextAreaElement).value,
    ).toContain('"kty":"oct"');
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
