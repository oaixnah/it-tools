import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { executeEncoding } from "@/lib/tools/encoding/transform";
import type {
  EncodingRequest,
  EncodingResponse,
} from "@/lib/tools/encoding/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { BaseEncoder } from "./base-encoder/base-encoder";
import { TextEscape } from "./text-escape/text-escape";
import { UrlEncoder } from "./url-encoder/url-encoder";

const executor: ToolExecutor<EncodingRequest, EncodingResponse> = {
  async execute(input) {
    return executeEncoding(input);
  },
};

describe("encoding tools", () => {
  it("encodes a binary file and previews non-UTF-8 decoded bytes", async () => {
    const user = userEvent.setup();
    render(<BaseEncoder locale="en" executor={executor} />);

    await user.upload(
      screen.getByLabelText("Choose input file"),
      new File([Uint8Array.from([0, 255])], "bytes.bin"),
    );
    await user.click(screen.getByRole("button", { name: "Encode" }));
    expect(screen.getByLabelText("Output")).toHaveValue("AP8=");

    await user.selectOptions(screen.getByLabelText("Operation"), "decode");
    await user.clear(screen.getByLabelText("Input"));
    await user.type(screen.getByLabelText("Input"), "AP8=");
    await user.click(screen.getByRole("button", { name: "Decode" }));
    expect(screen.getByLabelText("Hex preview")).toHaveValue("00 ff");
    expect(screen.getByRole("button", { name: "Copy" })).toBeDisabled();
  });

  it("parses duplicate query parameters and rebuilds them in order", async () => {
    const user = userEvent.setup();
    render(<UrlEncoder locale="en" executor={executor} />);

    await user.click(screen.getByRole("button", { name: "Query string" }));
    const input = screen.getByLabelText("URL or query string");
    await user.clear(input);
    await user.type(input, "https://example.test/?tag=a&tag=b+two&=empty");
    await user.click(screen.getByRole("button", { name: "Parse" }));
    expect(screen.getByLabelText("Key 1")).toHaveValue("tag");
    expect(screen.getByLabelText("Value 2")).toHaveValue("b two");
    expect(screen.getByLabelText("Key 3")).toHaveValue("");

    await user.click(screen.getByRole("button", { name: "Build" }));
    expect(screen.getByLabelText("Output")).toHaveValue(
      "?tag=a&tag=b+two&=empty",
    );
  });

  it("escapes HTML and supplementary Unicode characters", async () => {
    const user = userEvent.setup();
    render(<TextEscape locale="en" executor={executor} />);

    const input = screen.getByLabelText("Input");
    await user.clear(input);
    await user.type(input, '<p title="x">Tom & Jerry</p>');
    await user.click(screen.getByRole("button", { name: "Escape" }));
    expect(screen.getByLabelText("Output")).toHaveValue(
      "&lt;p title=&quot;x&quot;&gt;Tom &amp; Jerry&lt;/p&gt;",
    );

    await user.click(screen.getByRole("button", { name: "Unicode Escape" }));
    await user.clear(input);
    await user.type(input, "😀");
    await user.click(screen.getByRole("button", { name: "Escape" }));
    expect(screen.getByLabelText("Output")).toHaveValue("\\u{1F600}");
  });
});
