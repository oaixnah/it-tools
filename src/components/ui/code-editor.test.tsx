import { EditorView } from "@codemirror/view";
import { act, render, screen, waitFor } from "@testing-library/react";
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
});
