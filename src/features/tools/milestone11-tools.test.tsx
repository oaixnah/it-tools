import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { executeEncoding } from "@/lib/tools/encoding/transform";
import type {
  EncodingRequest,
  EncodingResponse,
} from "@/lib/tools/encoding/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { chooseSelectOption } from "@/test/select";
import { JoseInspector } from "./jose-inspector/jose-inspector";
import { PunycodeConverter } from "./punycode-converter/punycode-converter";

const executor: ToolExecutor<EncodingRequest, EncodingResponse> = {
  async execute(input) {
    return executeEncoding(input);
  },
};

describe("milestone 11 tools", () => {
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
      screen.getByText(/signatures are not verified and JWE is not decrypted/i),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Inspect" }));
    expect(screen.getByText("Structure passed")).toBeVisible();
    expect(screen.getByText("JWS")).toBeVisible();
    expect(screen.getByText("JWT Claims")).toBeVisible();
    expect(screen.getByText('"123"')).toBeVisible();
    expect(screen.getByRole("button", { name: "Copy report" })).toBeEnabled();
    expect(
      screen.getByRole("button", { name: "Download report" }),
    ).toBeEnabled();
  });

  it("reports recognizable JOSE structure errors instead of discarding the report", async () => {
    const user = userEvent.setup();
    render(<JoseInspector locale="en" executor={executor} />);
    const input = screen.getByLabelText("JWT / JWS / JWE");
    await user.clear(input);
    await user.type(input, "eyJhbGciOiJIUzI1NiJ9.e30.");
    await user.click(screen.getByRole("button", { name: "Inspect" }));
    expect(screen.getByText("Structure issues")).toBeVisible();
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
