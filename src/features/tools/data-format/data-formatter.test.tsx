import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  type DataFormatterDictionary,
  getDictionary,
} from "@/lib/i18n/dictionaries";
import { dataFormatExamples } from "@/lib/tools/data-format/examples";
import { transformData } from "@/lib/tools/data-format/transform";
import type {
  DataFormat,
  DataTransformInput,
  DataTransformOutput,
} from "@/lib/tools/data-format/types";
import type { ToolExecutionResult, ToolExecutor } from "@/lib/tools/types";
import { chooseSelectOption, readSelectOptions } from "@/test/select";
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
    historyControls,
  }: {
    value: string;
    onChange?: (value: string) => void;
    readOnly?: boolean;
    placeholder?: string;
    ariaLabelledBy: string;
    languageName: string;
    historyControls?: { label: string };
  }) => (
    <textarea
      value={value}
      onChange={(event) => onChange?.(event.target.value)}
      readOnly={readOnly}
      placeholder={placeholder}
      aria-labelledby={ariaLabelledBy}
      data-language={languageName}
      data-history-controls={historyControls?.label}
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
} satisfies Record<FormatterSourceFormat, DataFormatterDictionary>;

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
      locale="en"
      copy={formatterCopies[sourceFormat]}
      jsonExplorerCopy={
        sourceFormat === "json" ? dictionary.jsonFormatter : undefined
      }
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

  it("enables execution actions only when their required inputs exist", async () => {
    const user = userEvent.setup();
    renderFormatter();
    const input = screen.getByLabelText(/Input/);
    expect(input).toHaveAttribute("data-history-controls", "Edit history");

    for (const name of [
      "Format",
      "Minify",
      "Sort keys",
      "Repair",
      "Escape",
      "Unescape",
      "Validate",
      "Convert YAML",
      "Query",
      "Tree",
    ]) {
      expect(screen.getByRole("button", { name })).toBeDisabled();
    }
    expect(screen.getByRole("button", { name: "Example" })).toBeEnabled();

    fireEvent.change(input, { target: { value: "   " } });
    expect(screen.getByRole("button", { name: "Format" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Escape" })).toBeEnabled();

    fireEvent.change(input, { target: { value: "{}" } });
    expect(screen.getByRole("button", { name: "Format" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Query" })).toBeEnabled();

    fireEvent.change(screen.getByLabelText("JSONPath expression"), {
      target: { value: "" },
    });
    expect(screen.getByRole("button", { name: "Query" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByRole("button", { name: "Format" })).toBeDisabled();
  });

  it.each(["json", "yaml", "xml", "toml", "ini", "properties"] as const)(
    "exposes session edit history for %s input",
    (sourceFormat) => {
      renderFormatter(sourceFormat);
      expect(screen.getByLabelText(/Input/)).toHaveAttribute(
        "data-history-controls",
        "Edit history",
      );
      expect(screen.getByLabelText(/Output/)).not.toHaveAttribute(
        "data-history-controls",
      );
    },
  );

  it.each([
    ["json", ".json", "application/json"],
    ["yaml", ".yml", "application/yaml"],
    ["xml", ".xml", "application/xml"],
    ["toml", ".toml", "application/toml"],
    ["ini", ".ini", "text/plain"],
    ["properties", ".properties", "text/x-java-properties"],
  ] as const)(
    "offers matching file selection metadata for %s",
    (sourceFormat, extension, mimeType) => {
      renderFormatter(sourceFormat);
      const picker = screen.getByLabelText(
        `Choose file · ${dictionary.formats[sourceFormat]}`,
      );
      expect(picker).toHaveAttribute(
        "accept",
        expect.stringContaining(extension),
      );
      expect(picker).toHaveAttribute(
        "accept",
        expect.stringContaining(mimeType),
      );
      expect(screen.getByText(/current page memory only/)).toBeVisible();
    },
  );

  it("imports a matching strict UTF-8 file and clears stale output", async () => {
    const user = userEvent.setup();
    renderFormatter("json");
    const input = screen.getByLabelText(/Input/);
    const output = screen.getByLabelText(/Output/);
    fireEvent.change(input, { target: { value: '{"old":true}' } });
    await user.click(screen.getByRole("button", { name: "Format" }));
    await waitFor(() => expect(output).not.toHaveValue(""));
    await user.click(screen.getByRole("button", { name: "Clear" }));

    await user.upload(
      screen.getByLabelText("Choose file · JSON"),
      new File(['{"imported":true}'], "source.json", {
        type: "application/json",
      }),
    );

    await waitFor(() => expect(input).toHaveValue('{"imported":true}'));
    expect(output).toHaveValue("");
  });

  it("confirms before a file replaces non-empty input", async () => {
    const user = userEvent.setup();
    renderFormatter("yaml");
    const input = screen.getByLabelText(/Input/);
    const picker = screen.getByLabelText("Choose file · YAML");
    fireEvent.change(input, { target: { value: "keep: true" } });
    const replacement = new File(["next: true"], "source.yaml", {
      type: "application/yaml",
    });

    await user.upload(picker, replacement);
    expect(
      await screen.findByRole("dialog", { name: "Replace the current input?" }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(input).toHaveValue("keep: true");

    await user.upload(picker, replacement);
    await user.click(
      await screen.findByRole("button", { name: "Replace input" }),
    );
    expect(input).toHaveValue("next: true");
  });

  it("rejects multiple, mismatched, and malformed UTF-8 files inline", async () => {
    renderFormatter("json");
    const zone = screen.getByTestId("json-file-drop-zone");
    const first = new File(["{}"], "one.json", { type: "application/json" });
    const second = new File(["{}"], "two.json", { type: "application/json" });
    fireEvent.drop(zone, { dataTransfer: { files: [first, second] } });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Import one file at a time.",
    );

    fireEvent.drop(zone, {
      dataTransfer: {
        files: [new File(["{}"], "source.xml", { type: "application/xml" })],
      },
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /does not match the current source format/,
    );

    fireEvent.drop(zone, {
      dataTransfer: {
        files: [
          new File([new Uint8Array([0xc3, 0x28])], "source.json", {
            type: "application/json",
          }),
        ],
      },
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The file is not valid UTF-8 text.",
    );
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

  it("queries JSONPath on Enter and always returns an array", async () => {
    const user = userEvent.setup();
    const executor = createExecutor();
    renderFormatter("json", executor);
    const input = screen.getByLabelText(/Input/);
    const query = screen.getByLabelText("JSONPath expression");

    expect(query).toHaveValue("$");
    fireEvent.change(input, {
      target: {
        value: '{"items":[{"name":"Ada"},{"name":"Lin"}],"other":true}',
      },
    });
    await user.clear(query);
    fireEvent.change(query, { target: { value: "$.items[*].name" } });
    await user.keyboard("{Enter}");

    await waitFor(() =>
      expect(screen.getByLabelText(/Output/)).toHaveValue(
        '[\n  "Ada",\n  "Lin"\n]',
      ),
    );
    expect(executor.execute).toHaveBeenLastCalledWith(
      expect.objectContaining({
        operation: "query",
        queryExpression: "$.items[*].name",
      }),
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(input).toHaveValue(
      '{"items":[{"name":"Ada"},{"name":"Lin"}],"other":true}',
    );
  });

  it("reports disabled JSONPath filters with query-specific copy", async () => {
    const user = userEvent.setup();
    renderFormatter();
    fireEvent.change(screen.getByLabelText(/Input/), {
      target: { value: '{"items":[{"active":true}]}' },
    });
    const query = screen.getByLabelText("JSONPath expression");
    await user.clear(query);
    fireEvent.change(query, {
      target: { value: "$.items[?(@.active)]" },
    });
    await user.click(screen.getByRole("button", { name: "Query" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Invalid JSONPath query: JSONPath filter and script expressions are disabled/,
    );

    fireEvent.change(screen.getByLabelText(/Input/), {
      target: { value: '{"broken":}' },
    });
    fireEvent.change(query, { target: { value: "$" } });
    await user.click(screen.getByRole("button", { name: "Query" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Invalid format:/,
    );
  });

  it("inspects stale input for tree view and reuses a current structured result", async () => {
    const user = userEvent.setup();
    const executor = createExecutor();
    renderFormatter("json", executor);
    const input = screen.getByLabelText(/Input/);

    fireEvent.change(input, {
      target: { value: '{"nested":{"enabled":true}}' },
    });
    await user.click(screen.getByRole("button", { name: "Tree" }));
    expect(
      await screen.findByRole("button", { name: 'Expand "nested"' }),
    ).toBeVisible();
    expect(executor.execute).toHaveBeenCalledTimes(1);
    expect(executor.execute).toHaveBeenLastCalledWith(
      expect.objectContaining({ operation: "inspect" }),
      expect.anything(),
    );

    await user.click(screen.getByRole("button", { name: "Text" }));
    expect(screen.getByLabelText(/Output/)).toHaveValue(
      '{\n  "nested": {\n    "enabled": true\n  }\n}',
    );
    await user.click(screen.getByRole("button", { name: "Tree" }));
    expect(executor.execute).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Text" }));
    fireEvent.change(input, { target: { value: '{"next":1}' } });
    await user.click(screen.getByRole("button", { name: "Tree" }));
    await waitFor(() => expect(executor.execute).toHaveBeenCalledTimes(2));
    expect(screen.getByText('"next"')).toBeVisible();
  });

  it("copies and downloads the complete result while tree view is active", async () => {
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
    renderFormatter();
    fireEvent.change(screen.getByLabelText(/Input/), {
      target: { value: '{"nested":{"enabled":true}}' },
    });
    await user.click(screen.getByRole("button", { name: "Tree" }));
    await screen.findByRole("button", { name: 'Expand "nested"' });
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: clipboardWrite },
    });

    await user.click(screen.getByRole("button", { name: "Copy" }));
    expect(clipboardWrite).toHaveBeenCalledWith(
      '{\n  "nested": {\n    "enabled": true\n  }\n}',
    );
    await user.click(screen.getByRole("button", { name: "Download" }));
    expect(clickSpy).toHaveBeenCalled();
    expect(downloadName).toBe("formatted.json");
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

    await chooseSelectOption(user, "Target format", "XML");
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

  it("offers all other formats as conversion targets", async () => {
    const user = userEvent.setup();
    renderFormatter("ini");
    expect(await readSelectOptions(user, "Target format")).toEqual([
      "JSON",
      "YAML",
      "XML",
      "TOML",
      "Properties",
    ]);
    expect(screen.queryByRole("button", { name: "Minify" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Sort keys" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Repair" })).toBeNull();
    expect(screen.queryByLabelText("JSONPath expression")).toBeNull();
    expect(screen.queryByRole("button", { name: "Tree" })).toBeNull();
  });

  it("adds CSV and TSV conversion targets only to JSON", async () => {
    const user = userEvent.setup();
    const { unmount } = renderFormatter("json");
    expect(await readSelectOptions(user, "Target format")).toEqual([
      "YAML",
      "XML",
      "TOML",
      "INI",
      "Properties",
      "CSV",
      "TSV",
    ]);

    unmount();
    renderFormatter("yaml");
    expect(await readSelectOptions(user, "Target format")).not.toContain("CSV");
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
