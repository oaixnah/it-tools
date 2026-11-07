import { EditorView } from "@codemirror/view";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { executeSerialization } from "@/lib/tools/serialization/transform";
import type {
  SerializationRequest,
  SerializationResponse,
} from "@/lib/tools/serialization/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { chooseSelectOption } from "@/test/select";
import { BinarySerialization } from "./binary-serialization";

const executor: ToolExecutor<SerializationRequest, SerializationResponse> = {
  execute(input) {
    return executeSerialization(input);
  },
};

function editorViewFor(element: HTMLElement) {
  const view = EditorView.findFromDOM(element);
  if (!view) throw new Error("Expected CodeMirror editor view");
  return view;
}

function replaceEditor(element: HTMLElement, value: string) {
  const view = editorViewFor(element);
  act(() => {
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: value },
    });
  });
}

function editorValue(element: HTMLElement) {
  return editorViewFor(element).state.doc.toString();
}

function historyButtonFor(element: HTMLElement, name: "Undo" | "Redo") {
  const editor = element.closest(".code-editor");
  if (!editor) throw new Error("Expected CodeMirror editor container");
  return within(editor).getByRole("button", { name });
}

describe("BinarySerialization", () => {
  it("encodes Protobuf and exposes Hex, Base64, copy, and download output", async () => {
    const user = userEvent.setup();
    render(<BinarySerialization locale="en" executor={executor} />);

    await user.click(screen.getByRole("button", { name: "Encode" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Serialization output")).not.toHaveValue(""),
    );
    expect(screen.getByText(/PROTOBUF/)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Base64" }));
    expect(
      screen.getByLabelText<HTMLInputElement>("Serialization output").value,
    ).toMatch(/^[A-Za-z0-9+/]+=*$/);
    expect(screen.getByRole("button", { name: "Copy output" })).toBeEnabled();
    expect(
      screen.getByRole("button", { name: "Download output" }),
    ).toBeEnabled();
  });

  it("decodes MessagePack and CBOR from text encodings", async () => {
    const user = userEvent.setup();
    render(<BinarySerialization locale="en" executor={executor} />);

    await user.click(screen.getByRole("button", { name: "MessagePack" }));
    await chooseSelectOption(user, "Operation", "Binary → JSON");
    await chooseSelectOption(user, "Binary input", "Hex");
    replaceEditor(screen.getByLabelText("HEX input"), "81a16101");
    await user.click(screen.getByRole("button", { name: "Decode" }));
    await waitFor(() =>
      expect(
        screen.getByLabelText<HTMLInputElement>("Serialization output").value,
      ).toContain('"a": 1'),
    );

    await user.click(screen.getByRole("button", { name: "CBOR" }));
    replaceEditor(screen.getByLabelText("HEX input"), "a1616101");
    await user.click(screen.getByRole("button", { name: "Decode" }));
    await waitFor(() =>
      expect(
        screen.getByLabelText<HTMLInputElement>("Serialization output").value,
      ).toContain('"a": 1'),
    );
  });

  it("isolates schema, JSON, binary text, and file history", async () => {
    const user = userEvent.setup();
    render(<BinarySerialization locale="en" executor={executor} />);

    const schema = screen.getByLabelText("Schema source 1");
    const json = screen.getByLabelText("Extended JSON input");
    expect(
      screen.getAllByRole("toolbar", { name: "Edit history" }),
    ).toHaveLength(2);
    replaceEditor(schema, 'syntax = "proto3"; message Changed {}');
    replaceEditor(json, '{"changed":true}');
    expect(historyButtonFor(schema, "Undo")).toBeEnabled();
    expect(historyButtonFor(json, "Undo")).toBeEnabled();
    await user.click(historyButtonFor(schema, "Undo"));
    expect(editorValue(schema)).toContain("message Item");

    await user.click(screen.getByRole("button", { name: "MessagePack" }));
    expect(screen.queryByLabelText("Schema source 1")).not.toBeInTheDocument();
    expect(historyButtonFor(json, "Undo")).toBeEnabled();

    await chooseSelectOption(user, "Operation", "Binary → JSON");
    const binary = screen.getByLabelText("HEX input");
    expect(historyButtonFor(binary, "Undo")).toBeDisabled();
    replaceEditor(binary, "81a16101");
    await chooseSelectOption(user, "Binary input", "Base64");
    const base64 = screen.getByLabelText("BASE64 input");
    expect(editorValue(base64)).toBe("81a16101");
    expect(historyButtonFor(base64, "Undo")).toBeEnabled();

    await user.upload(
      screen.getByLabelText("Choose binary input file"),
      new File([Uint8Array.from([0x81, 0xa1, 0x61, 0x01])], "data.bin"),
    );
    expect(
      screen.queryByRole("toolbar", { name: "Edit history" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/data\.bin/)).toBeVisible();

    await chooseSelectOption(user, "Binary input", "Hex");
    const restoredBinary = screen.getByLabelText("HEX input");
    expect(editorValue(restoredBinary)).toBe("81a16101");
    expect(historyButtonFor(restoredBinary, "Undo")).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Clear" }));
    await waitFor(() => expect(editorValue(restoredBinary)).toBe(""));
    await user.click(historyButtonFor(restoredBinary, "Undo"));
    expect(editorValue(restoredBinary)).toBe("81a16101");

    expect(screen.getByLabelText("Serialization output")).not.toHaveAttribute(
      "data-history-controls",
    );
  });

  it("accepts multiple editable schema files and exposes cancellation", async () => {
    const user = userEvent.setup();
    const pending: ToolExecutor<SerializationRequest, SerializationResponse> = {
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
    render(<BinarySerialization locale="en" executor={pending} />);

    await user.upload(screen.getByLabelText("Choose Protobuf schema files"), [
      new File(
        ['syntax="proto3"; package x; message Common {}'],
        "common.proto",
      ),
      new File(
        ['syntax="proto3"; package x; import "common.proto"; message Root {}'],
        "root.proto",
      ),
    ]);
    expect(screen.getByLabelText("Virtual path 2")).toHaveValue("root.proto");
    await user.clear(screen.getByLabelText("Protobuf message type"));
    await user.type(screen.getByLabelText("Protobuf message type"), "x.Root");
    await user.click(screen.getByRole("button", { name: "Encode" }));
    const cancel = screen.getByRole("button", { name: "Cancel" });
    expect(cancel).toBeVisible();
    await user.click(cancel);
    expect(
      screen.queryByRole("button", { name: "Cancel" }),
    ).not.toBeInTheDocument();
  });
});
