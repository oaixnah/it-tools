import { EditorView } from "@codemirror/view";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { getDataFormatLanguage } from "@/features/tools/data-format/editor-language";
import { CodeEditor } from "./code-editor";

afterEach(() => vi.restoreAllMocks());

function editorViewFor(element: HTMLElement): EditorView {
  const view = EditorView.findFromDOM(element);
  if (!view) throw new Error("Expected CodeMirror editor view");
  return view;
}

describe("CodeEditor", () => {
  it("exposes an accessible controlled editor and syncs external values", async () => {
    const onChange = vi.fn();
    const language = getDataFormatLanguage("json");
    const { rerender } = render(
      <>
        <span id="input-label">Input · JSON</span>
        <CodeEditor
          value=""
          language={language}
          languageName="json"
          ariaLabelledBy="input-label"
          placeholder="Paste JSON"
          onChange={onChange}
        />
      </>,
    );

    const editor = screen.getByRole("textbox", { name: "Input · JSON" });
    expect(editor).toHaveAttribute("contenteditable", "true");
    expect(editor).toHaveAttribute("aria-readonly", "false");
    expect(editor).toHaveAttribute("data-language", "json");
    expect(screen.getByText("Paste JSON")).toHaveClass("cm-placeholder");

    const view = editorViewFor(editor);
    act(() => {
      view.dispatch({ changes: { from: 0, insert: '{"ok":true}' } });
    });
    expect(onChange).toHaveBeenLastCalledWith('{"ok":true}');

    rerender(
      <>
        <span id="input-label">Input · JSON</span>
        <CodeEditor
          value='{"external":2}'
          language={language}
          languageName="json"
          ariaLabelledBy="input-label"
          placeholder="Paste JSON"
          onChange={onChange}
        />
      </>,
    );

    await waitFor(() =>
      expect(editorViewFor(editor).state.doc.toString()).toBe('{"external":2}'),
    );
  });

  it("keeps read-only output focusable and destroys its editor view", () => {
    const destroy = vi.spyOn(EditorView.prototype, "destroy");
    const { unmount } = render(
      <>
        <span id="output-label">Output · YAML</span>
        <CodeEditor
          value="name: IT Tools\n"
          language={getDataFormatLanguage("yaml")}
          languageName="yaml"
          ariaLabelledBy="output-label"
          readOnly
        />
      </>,
    );

    const editor = screen.getByRole("textbox", { name: "Output · YAML" });
    expect(editor).toHaveAttribute("contenteditable", "false");
    expect(editor).toHaveAttribute("aria-readonly", "true");
    expect(editor).toHaveAttribute("tabindex", "0");

    unmount();
    expect(destroy).toHaveBeenCalledOnce();
  });

  it("exposes validation state and forwards bubbled keyboard shortcuts", () => {
    const onKeyDown = vi.fn();
    render(
      <>
        <span id="invalid-input-label">Command</span>
        <CodeEditor
          value="curl https://example.com"
          language={getDataFormatLanguage("csv")}
          languageName="plain-text"
          ariaLabelledBy="invalid-input-label"
          ariaInvalid
          onKeyDown={onKeyDown}
        />
      </>,
    );

    const editor = screen.getByRole("textbox", { name: "Command" });
    expect(editor).toHaveAttribute("aria-invalid", "true");
    fireEvent.keyDown(editor, { key: "Enter", ctrlKey: true });
    expect(onKeyDown).toHaveBeenCalledOnce();
  });

  it("keeps external replacements as a separate undoable history step", async () => {
    const historyControls = {
      label: "Edit history",
      undo: "Undo",
      redo: "Redo",
    };
    const { rerender } = render(
      <>
        <span id="replacement-input-label">Source</span>
        <CodeEditor
          value="before replacement"
          language={getDataFormatLanguage("csv")}
          languageName="plain-text"
          ariaLabelledBy="replacement-input-label"
          historyControls={historyControls}
        />
      </>,
    );
    const editor = screen.getByRole("textbox", { name: "Source" });
    const undoButton = screen.getByRole("button", { name: "Undo" });
    expect(undoButton).toBeDisabled();

    rerender(
      <>
        <span id="replacement-input-label">Source</span>
        <CodeEditor
          value="after replacement"
          language={getDataFormatLanguage("csv")}
          languageName="plain-text"
          ariaLabelledBy="replacement-input-label"
          historyControls={historyControls}
        />
      </>,
    );
    await waitFor(() => expect(undoButton).toBeEnabled());
    expect(editorViewFor(editor).state.doc.toString()).toBe(
      "after replacement",
    );
    fireEvent.click(undoButton);
    expect(editorViewFor(editor).state.doc.toString()).toBe(
      "before replacement",
    );
  });

  it("provides discoverable in-memory undo and redo controls", async () => {
    const onChange = vi.fn();
    render(
      <>
        <span id="history-input-label">Input · JSON</span>
        <CodeEditor
          value=""
          language={getDataFormatLanguage("json")}
          languageName="json"
          ariaLabelledBy="history-input-label"
          onChange={onChange}
          historyControls={{
            label: "Edit history",
            undo: "Undo",
            redo: "Redo",
          }}
        />
      </>,
    );

    const editor = screen.getByRole("textbox", { name: "Input · JSON" });
    const undoButton = screen.getByRole("button", { name: "Undo" });
    const redoButton = screen.getByRole("button", { name: "Redo" });
    expect(screen.getByRole("toolbar", { name: "Edit history" })).toBeVisible();
    expect(undoButton).toBeDisabled();
    expect(redoButton).toBeDisabled();

    const view = editorViewFor(editor);
    act(() => {
      view.dispatch({ changes: { from: 0, insert: '{"ok":true}' } });
    });
    await waitFor(() => expect(undoButton).toBeEnabled());

    fireEvent.click(undoButton);
    expect(view.state.doc.toString()).toBe("");
    expect(onChange).toHaveBeenLastCalledWith("");
    await waitFor(() => expect(redoButton).toBeEnabled());

    fireEvent.click(redoButton);
    expect(view.state.doc.toString()).toBe('{"ok":true}');
    expect(onChange).toHaveBeenLastCalledWith('{"ok":true}');
  });
});
