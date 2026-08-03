import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { executeEncoding } from "@/lib/tools/encoding/transform";
import type {
  EncodingRequest,
  EncodingResponse,
} from "@/lib/tools/encoding/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { chooseSelectOption } from "@/test/select";
import { BaseEncoder } from "./base-encoder/base-encoder";
import { MailEncoding } from "./mail-encoding/mail-encoding";
import { TextEscape } from "./text-escape/text-escape";
import { UrlEncoder } from "./url-encoder/url-encoder";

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

describe("encoding tools", () => {
  it("encodes a binary file and previews non-UTF-8 decoded bytes", async () => {
    const user = userEvent.setup();
    render(<BaseEncoder locale="en" executor={executor} />);

    expect(screen.getByLabelText("Input")).toHaveAttribute(
      "data-history-controls",
      "Edit history",
    );

    await user.upload(
      screen.getByLabelText("Choose input file"),
      new File([Uint8Array.from([0, 255])], "bytes.bin"),
    );
    expect(screen.getByLabelText("Input")).toBeDisabled();
    expect(screen.getByLabelText("Input")).not.toHaveAttribute(
      "data-history-controls",
    );
    await user.click(screen.getByRole("button", { name: "Encode" }));
    expect(screen.getByLabelText("Output")).toHaveValue("AP8=");
    expect(screen.getByLabelText("Output")).not.toHaveAttribute(
      "data-history-controls",
    );

    await chooseSelectOption(user, "Operation", "Decode");
    expect(screen.getByLabelText("Input")).toHaveAttribute(
      "data-history-controls",
      "Edit history",
    );
    await user.clear(screen.getByLabelText("Input"));
    await user.type(screen.getByLabelText("Input"), "AP8=");
    await user.click(screen.getByRole("button", { name: "Decode" }));
    expect(screen.getByLabelText("Hex preview")).toHaveValue("00 ff");
    expect(screen.getByRole("button", { name: "Copy" })).toBeDisabled();
  });

  it("adds Base32 and Base58 to the byte workbench", async () => {
    const user = userEvent.setup();
    render(<BaseEncoder locale="en" executor={executor} />);

    await user.click(screen.getByRole("button", { name: "Base32" }));
    const input = screen.getByLabelText("Input");
    await user.clear(input);
    await user.type(input, "foobar");
    await user.click(screen.getByRole("button", { name: "Encode" }));
    expect(screen.getByLabelText("Output")).toHaveValue("MZXW6YTBOI======");

    await user.click(screen.getByRole("button", { name: "Base58" }));
    await user.clear(input);
    await user.type(input, "Hello World");
    await user.click(screen.getByRole("button", { name: "Encode" }));
    expect(screen.getByLabelText("Output")).toHaveValue("JxF12TrwUP45BMd");
  });

  it("parses duplicate query parameters and rebuilds them in order", async () => {
    const user = userEvent.setup();
    render(<UrlEncoder locale="en" executor={executor} />);

    await user.click(screen.getByRole("button", { name: "Query string" }));
    const input = screen.getByLabelText("URL or query string");
    expect(input).toHaveAttribute("data-history-controls", "Edit history");
    expect(screen.getByLabelText("Key 1")).not.toHaveAttribute(
      "data-history-controls",
    );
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
    expect(input).toHaveAttribute("data-history-controls", "Edit history");
    await user.clear(input);
    await user.type(input, '<p title="x">Tom & Jerry</p>');
    await user.click(screen.getByRole("button", { name: "Escape" }));
    expect(screen.getByLabelText("Output")).toHaveValue(
      "&lt;p title=&quot;x&quot;&gt;Tom &amp; Jerry&lt;/p&gt;",
    );
    expect(screen.getByLabelText("Output")).not.toHaveAttribute(
      "data-history-controls",
    );

    await user.click(screen.getByRole("button", { name: "Unicode Escape" }));
    await user.clear(input);
    await user.type(input, "😀");
    await user.click(screen.getByRole("button", { name: "Escape" }));
    expect(screen.getByLabelText("Output")).toHaveValue("\\u{1F600}");
  });

  it("keeps an unedited escape file import out of history", async () => {
    const user = userEvent.setup();
    render(<TextEscape locale="en" executor={executor} />);
    await user.upload(
      screen.getByLabelText("Upload text file"),
      new File(["<strong>private</strong>"], "private.html", {
        type: "text/html",
      }),
    );
    await user.click(screen.getByRole("button", { name: "Replace field" }));
    await user.click(screen.getByRole("button", { name: "Escape" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Output")).toHaveValue(
        "&lt;strong&gt;private&lt;/strong&gt;",
      ),
    );
    expect(history.recordSuccess).not.toHaveBeenCalled();
  });

  it("tracks query parameters derived from an imported URL", async () => {
    const user = userEvent.setup();
    render(<UrlEncoder locale="en" executor={executor} />);
    await user.upload(
      screen.getByLabelText("Upload text file"),
      new File(["?secret=private"], "private.uri", {
        type: "text/uri-list",
      }),
    );
    await user.click(screen.getByRole("button", { name: "Replace field" }));
    await user.click(screen.getByRole("button", { name: "Query string" }));
    await user.click(screen.getByRole("button", { name: "Parse" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Value 1")).toHaveValue("private"),
    );
    expect(history.recordSuccess).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText("Value 1"));
    await user.type(screen.getByLabelText("Value 1"), "edited");
    await user.click(screen.getByRole("button", { name: "Build" }));
    await waitFor(() => expect(history.recordSuccess).toHaveBeenCalledTimes(1));
    expect(screen.getByLabelText("Output")).toHaveValue("?secret=edited");
  });

  it("encodes quoted-printable and MIME Header values", async () => {
    const user = userEvent.setup();
    render(<MailEncoding locale="en" executor={executor} />);

    const input = screen.getByLabelText("Input");
    expect(input).toHaveAttribute("data-history-controls", "Edit history");
    await user.clear(input);
    await user.type(input, "Hello 世界");
    await user.click(screen.getByRole("button", { name: "Encode" }));
    expect(screen.getByLabelText("Output")).toHaveValue(
      "Hello =E4=B8=96=E7=95=8C",
    );

    await user.click(screen.getByRole("button", { name: "MIME Header" }));
    expect(screen.getByLabelText("Input")).toHaveAttribute(
      "data-history-controls",
      "Edit history",
    );
    await user.clear(input);
    await user.type(input, "Hello 世界");
    await user.click(screen.getByRole("button", { name: "Encode" }));
    expect(screen.getByLabelText("Output")).toHaveValue(
      "=?UTF-8?Q?Hello_=E4=B8=96=E7=95=8C?=",
    );
  });

  it("uploads and recovers binary quoted-printable data", async () => {
    const user = userEvent.setup();
    render(<MailEncoding locale="en" executor={executor} />);

    await user.upload(
      screen.getByLabelText("Choose input file"),
      new File([Uint8Array.from([0, 255])], "mail.bin"),
    );
    expect(screen.getByLabelText("Input")).toBeDisabled();
    expect(screen.getByLabelText("Input")).not.toHaveAttribute(
      "data-history-controls",
    );
    await user.click(screen.getByRole("button", { name: "Encode" }));
    expect(screen.getByLabelText("Output")).toHaveValue("=00=FF");
    expect(screen.getByLabelText("Output")).not.toHaveAttribute(
      "data-history-controls",
    );

    await chooseSelectOption(user, "Operation", "Decode");
    const input = screen.getByLabelText("Input");
    expect(input).toHaveAttribute("data-history-controls", "Edit history");
    await user.clear(input);
    await user.type(input, "=00=FF");
    await user.click(screen.getByRole("button", { name: "Decode" }));
    expect(screen.getByLabelText("Hex preview")).toHaveValue("00 ff");
    expect(screen.getByRole("button", { name: "Copy" })).toBeDisabled();
  });
});
