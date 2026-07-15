import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getDictionary } from "@/lib/i18n/dictionaries";
import { dataFormatExamples } from "@/lib/tools/data-format/examples";
import { transformData } from "@/lib/tools/data-format/transform";
import type {
  DataFormat,
  DataTransformInput,
  DataTransformOutput,
} from "@/lib/tools/data-format/types";
import type { ToolExecutionResult, ToolExecutor } from "@/lib/tools/types";
import { DataFormatter } from "./data-formatter";

const { toastSuccess, toastError, clipboardWrite } = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  clipboardWrite: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

vi.mock("@/components/ui/code-editor", () => ({
  CodeEditor: ({
    value,
    onChange,
    readOnly,
    placeholder,
    ariaLabelledBy,
    languageName,
  }: {
    value: string;
    onChange?: (value: string) => void;
    readOnly?: boolean;
    placeholder?: string;
    ariaLabelledBy: string;
    languageName: string;
  }) => (
    <textarea
      value={value}
      onChange={(event) => onChange?.(event.target.value)}
      readOnly={readOnly}
      placeholder={placeholder}
      aria-labelledby={ariaLabelledBy}
      data-language={languageName}
    />
  ),
}));

const dictionary = getDictionary("en");
type FormatterSourceFormat = Exclude<DataFormat, "csv" | "tsv">;
const formatterCopies = {
  json: dictionary.jsonFormatter,
  yaml: dictionary.yamlFormatter,
  xml: dictionary.xmlFormatter,
  toml: dictionary.tomlFormatter,
  ini: dictionary.iniFormatter,
  properties: dictionary.propertiesFormatter,
} satisfies Record<FormatterSourceFormat, typeof dictionary.jsonFormatter>;

function createExecutor(): ToolExecutor<
  DataTransformInput,
  DataTransformOutput
> {
  return { execute: vi.fn(async (input) => transformData(input)) };
}

function renderFormatter(
  sourceFormat: FormatterSourceFormat = "json",
  executor = createExecutor(),
) {
  return render(
    <DataFormatter
      sourceFormat={sourceFormat}
      copy={formatterCopies[sourceFormat]}
      formatNames={dictionary.formats}
      executor={executor}
    />,
  );
}

describe("DataFormatter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clipboardWrite.mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: clipboardWrite },
    });
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: vi.fn(() => "blob:data"),
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: vi.fn(),
    });
  });

  it("formats and minifies JSON", async () => {
    const user = userEvent.setup();
    renderFormatter();
    const input = screen.getByLabelText(/Input/);
    const output = screen.getByLabelText(/Output/);

    fireEvent.change(input, {
      target: { value: '{"name":"IT Tools","count":2}' },
    });
    await user.click(screen.getByRole("button", { name: "Format" }));
    await waitFor(() =>
      expect((output as HTMLTextAreaElement).value).toContain('\n  "name"'),
    );

    await user.click(screen.getByRole("button", { name: "Minify" }));
    await waitFor(() =>
      expect(output).toHaveValue('{"name":"IT Tools","count":2}'),
    );
  });

  it("sorts keys and repairs JSON without replacing the input", async () => {
    const user = userEvent.setup();
    renderFormatter();
    const input = screen.getByLabelText(/Input/);
    const output = screen.getByLabelText(/Output/);

    fireEvent.change(input, {
      target: { value: '{"z":1,"nested":{"b":2,"a":1}}' },
    });
    await user.click(screen.getByRole("button", { name: "Sort keys" }));
    await waitFor(() =>
      expect(output).toHaveValue(
        '{\n  "nested": {\n    "a": 1,\n    "b": 2\n  },\n  "z": 1\n}',
      ),
    );
    expect(input).toHaveValue('{"z":1,"nested":{"b":2,"a":1}}');

    fireEvent.change(input, { target: { value: "{name:'IT Tools',}" } });
    await user.click(screen.getByRole("button", { name: "Repair" }));
    await waitFor(() =>
      expect(output).toHaveValue('{\n  "name": "IT Tools"\n}'),
    );
    expect(input).toHaveValue("{name:'IT Tools',}");
  });

  it("validates without replacing output and reports malformed locations", async () => {
    const user = userEvent.setup();
    renderFormatter();
    const input = screen.getByLabelText(/Input/);
    const output = screen.getByLabelText(/Output/);

    fireEvent.change(input, { target: { value: '{"ok":true}' } });
    await user.click(screen.getByRole("button", { name: "Format" }));
    await waitFor(() => expect(output).not.toHaveValue(""));
    const formatted = (output as HTMLTextAreaElement).value;

    await user.click(screen.getByRole("button", { name: "Validate" }));
    await waitFor(() => expect(toastSuccess).toHaveBeenCalled());
    expect(output).toHaveValue(formatted);

    fireEvent.change(input, { target: { value: '{"broken":}' } });
    await user.click(screen.getByRole("button", { name: "Validate" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /line 1, column/,
    );
  });

  it("converts selected output formats", async () => {
    const user = userEvent.setup();
    renderFormatter();
    fireEvent.change(screen.getByLabelText(/Input/), {
      target: { value: '{"root":{"name":"IT Tools"}}' },
    });

    await user.selectOptions(screen.getByLabelText("Target format"), "xml");
    await user.click(screen.getByRole("button", { name: "Convert XML" }));
    await waitFor(() =>
      expect(
        (screen.getByLabelText(/Output/) as HTMLTextAreaElement).value,
      ).toContain("<root>"),
    );
  });

  it("converts YAML to JSON", async () => {
    const user = userEvent.setup();
    renderFormatter("yaml");
    fireEvent.change(screen.getByLabelText(/Input/), {
      target: { value: "name: IT Tools\nenabled: true\n" },
    });
    await user.click(screen.getByRole("button", { name: "Convert JSON" }));
    await waitFor(() =>
      expect(
        (screen.getByLabelText(/Output/) as HTMLTextAreaElement).value,
      ).toContain('"enabled": true'),
    );
  });

  it("offers all other formats as conversion targets", () => {
    renderFormatter("ini");
    const select = screen.getByLabelText("Target format") as HTMLSelectElement;
    expect(Array.from(select.options, (option) => option.value)).toEqual([
      "json",
      "yaml",
      "xml",
      "toml",
      "properties",
    ]);
    expect(screen.queryByRole("button", { name: "Minify" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Sort keys" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Repair" })).toBeNull();
  });

  it("adds CSV and TSV conversion targets only to JSON", () => {
    const { unmount } = renderFormatter("json");
    expect(
      Array.from(
        (screen.getByLabelText("Target format") as HTMLSelectElement).options,
        (option) => option.value,
      ),
    ).toEqual(["yaml", "xml", "toml", "ini", "properties", "csv", "tsv"]);

    unmount();
    renderFormatter("yaml");
    expect(
      Array.from(
        (screen.getByLabelText("Target format") as HTMLSelectElement).options,
        (option) => option.value,
      ),
    ).not.toContain("csv");
  });

  it("loads an example by replacing input and clearing stale state", async () => {
    const user = userEvent.setup();
    renderFormatter("json");
    const input = screen.getByLabelText(/Input/);
    const output = screen.getByLabelText(/Output/);

    fireEvent.change(input, { target: { value: '{"old":true}' } });
    await user.click(screen.getByRole("button", { name: "Format" }));
    await waitFor(() => expect(output).not.toHaveValue(""));

    fireEvent.change(input, { target: { value: '{"broken":}' } });
    await user.click(screen.getByRole("button", { name: "Validate" }));
    expect(await screen.findByRole("alert")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Example" }));
    expect(input).toHaveValue(dataFormatExamples.json);
    expect(output).toHaveValue("");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("formats Properties comments and downloads with its extension", async () => {
    const user = userEvent.setup();
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    let downloadName = "";
    vi.spyOn(HTMLAnchorElement.prototype, "download", "set").mockImplementation(
      (value) => {
        downloadName = value;
      },
    );
    renderFormatter("properties");

    fireEvent.change(screen.getByLabelText(/Input/), {
      target: { value: "# keep\napp.name: demo\n" },
    });
    await user.click(screen.getByRole("button", { name: "Format" }));
    await waitFor(() =>
      expect(screen.getByLabelText(/Output/)).toHaveValue(
        "# keep\napp.name = demo\n",
      ),
    );

    await user.click(screen.getByRole("button", { name: "Download" }));
    expect(clickSpy).toHaveBeenCalled();
    expect(downloadName).toBe("formatted.properties");
  });

  it("copies, downloads with the output extension, and clears", async () => {
    const user = userEvent.setup();
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: clipboardWrite },
    });
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    let downloadName = "";
    const hrefSetter = vi.spyOn(HTMLAnchorElement.prototype, "download", "set");
    hrefSetter.mockImplementation((value) => {
      downloadName = value;
    });
    renderFormatter();

    fireEvent.change(screen.getByLabelText(/Input/), {
      target: { value: '{"name":"IT Tools"}' },
    });
    await user.click(screen.getByRole("button", { name: "Convert YAML" }));
    await waitFor(() =>
      expect(screen.getByLabelText(/Output/)).not.toHaveValue(""),
    );

    await user.click(screen.getByRole("button", { name: "Copy" }));
    expect(clipboardWrite).toHaveBeenCalledWith("name: IT Tools\n");

    await user.click(screen.getByRole("button", { name: "Download" }));
    expect(clickSpy).toHaveBeenCalled();
    expect(downloadName).toBe("formatted.yaml");

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByLabelText(/Input/)).toHaveValue("");
    expect(screen.getByLabelText(/Output/)).toHaveValue("");
  });

  it("cancels an active worker request", async () => {
    const executor: ToolExecutor<DataTransformInput, DataTransformOutput> = {
      execute: vi.fn(
        (_input, options) =>
          new Promise<ToolExecutionResult<DataTransformOutput>>((resolve) => {
            options?.signal?.addEventListener("abort", () => {
              resolve({
                ok: false,
                error: { code: "CANCELLED", message: "cancelled" },
              });
            });
          }),
      ),
    };
    renderFormatter("json", executor);
    fireEvent.change(screen.getByLabelText(/Input/), {
      target: { value: '{"large":true}' },
    });
    fireEvent.click(screen.getByRole("button", { name: "Format" }));
    expect(screen.getByRole("button", { name: "Example" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Sort keys" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Repair" })).toBeDisabled();
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      dictionary.jsonFormatter.cancelled,
    );
  });
});
