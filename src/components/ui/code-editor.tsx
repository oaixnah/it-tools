"use client";

import { classHighlighter } from "@lezer/highlight";
import {
  isolateHistory,
  redo,
  redoDepth,
  undo,
  undoDepth,
} from "@codemirror/commands";
import * as React from "react";
import { minimalSetup } from "codemirror";
import { Redo2, Undo2 } from "lucide-react";
import { bracketMatching, syntaxHighlighting } from "@codemirror/language";
import { highlightSelectionMatches, searchKeymap } from "@codemirror/search";
import {
  Annotation,
  Compartment,
  EditorState,
  type Extension,
} from "@codemirror/state";
import {
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
  placeholder as editorPlaceholder,
} from "@codemirror/view";

import { cn } from "@/lib/utils";
import { Button } from "./button";

const externalValueUpdate = Annotation.define<boolean>();

const editorTheme = EditorView.theme({
  "&": {
    height: "100%",
    width: "100%",
    backgroundColor: "transparent",
    color: "var(--foreground)",
    fontSize: "13px",
  },
  "&.cm-focused": {
    outline: "none",
    boxShadow: "inset 0 0 0 1px var(--ring)",
  },
  ".cm-scroller": {
    overflow: "auto",
    fontFamily: "var(--font-mono)",
    lineHeight: "1.25rem",
  },
  ".cm-content": {
    minHeight: "100%",
    padding: "0.75rem 0",
    caretColor: "var(--foreground)",
  },
  ".cm-line": {
    padding: "0 0.75rem",
  },
  ".cm-gutters": {
    backgroundColor: "color-mix(in oklab, var(--muted) 42%, transparent)",
    color: "var(--muted-foreground)",
    borderRight: "1px solid var(--border)",
  },
  ".cm-lineNumbers .cm-gutterElement": {
    minWidth: "2.25rem",
    padding: "0 0.5rem 0 0.375rem",
  },
  ".cm-activeLine, .cm-activeLineGutter": {
    backgroundColor: "color-mix(in oklab, var(--accent) 48%, transparent)",
  },
  ".cm-selectionBackground, &.cm-focused .cm-selectionBackground": {
    backgroundColor: "color-mix(in oklab, var(--primary) 22%, transparent)",
  },
  ".cm-selectionMatch": {
    backgroundColor: "color-mix(in oklab, var(--primary) 16%, transparent)",
  },
  ".cm-cursor": {
    borderLeftColor: "var(--foreground)",
  },
  ".cm-placeholder": {
    color: "var(--muted-foreground)",
    fontStyle: "normal",
  },
});

export type CodeEditorProps = {
  value: string;
  language: Extension;
  languageName: string;
  ariaLabelledBy: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  readOnly?: boolean;
  ariaInvalid?: boolean;
  onKeyDown?: React.KeyboardEventHandler<HTMLDivElement>;
  className?: string;
  historyControls?: {
    label: string;
    undo: string;
    redo: string;
  };
};

function editableExtensions(readOnly: boolean): Extension {
  return [EditorState.readOnly.of(readOnly), EditorView.editable.of(!readOnly)];
}

function contentAttributes({
  ariaLabelledBy,
  languageName,
  readOnly,
  ariaInvalid,
}: Pick<
  CodeEditorProps,
  "ariaLabelledBy" | "languageName" | "readOnly" | "ariaInvalid"
>): Extension {
  return EditorView.contentAttributes.of({
    role: "textbox",
    tabindex: "0",
    "aria-labelledby": ariaLabelledBy,
    "aria-multiline": "true",
    "aria-readonly": readOnly ? "true" : "false",
    "aria-invalid": ariaInvalid ? "true" : "false",
    "data-language": languageName,
    spellcheck: "false",
    autocapitalize: "off",
    autocomplete: "off",
  });
}

function placeholderExtension(placeholder?: string): Extension {
  return placeholder ? editorPlaceholder(placeholder) : [];
}

export function CodeEditor({
  value,
  language,
  languageName,
  ariaLabelledBy,
  onChange,
  placeholder,
  readOnly = false,
  ariaInvalid = false,
  onKeyDown,
  className,
  historyControls,
}: CodeEditorProps) {
  const mountRef = React.useRef<HTMLDivElement>(null);
  const viewRef = React.useRef<EditorView | null>(null);
  const onChangeRef = React.useRef(onChange);
  const historyControlsRef = React.useRef(historyControls);
  const [historyAvailability, setHistoryAvailability] = React.useState({
    undo: false,
    redo: false,
  });
  const compartmentsRef = React.useRef({
    language: new Compartment(),
    editable: new Compartment(),
    attributes: new Compartment(),
    placeholder: new Compartment(),
  });

  onChangeRef.current = onChange;
  historyControlsRef.current = historyControls;

  React.useEffect(() => {
    if (!mountRef.current) return;

    const compartments = compartmentsRef.current;
    const view = new EditorView({
      parent: mountRef.current,
      doc: value,
      extensions: [
        minimalSetup,
        lineNumbers(),
        highlightActiveLine(),
        highlightActiveLineGutter(),
        bracketMatching(),
        highlightSelectionMatches(),
        keymap.of(searchKeymap),
        EditorView.lineWrapping,
        syntaxHighlighting(classHighlighter),
        editorTheme,
        compartments.language.of(language),
        compartments.editable.of(editableExtensions(readOnly)),
        compartments.attributes.of(
          contentAttributes({
            ariaLabelledBy,
            languageName,
            readOnly,
            ariaInvalid,
          }),
        ),
        compartments.placeholder.of(placeholderExtension(placeholder)),
        EditorView.updateListener.of((update) => {
          const isExternalUpdate = update.transactions.some((transaction) =>
            transaction.annotation(externalValueUpdate),
          );

          if (update.docChanged && !isExternalUpdate) {
            onChangeRef.current?.(update.state.doc.toString());
          }

          if (historyControlsRef.current && update.transactions.length > 0) {
            const next = {
              undo: undoDepth(update.state) > 0,
              redo: redoDepth(update.state) > 0,
            };
            setHistoryAvailability((current) =>
              current.undo === next.undo && current.redo === next.redo
                ? current
                : next,
            );
          }
        }),
      ],
    });

    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, []);

  React.useEffect(() => {
    const view = viewRef.current;
    if (!view || view.state.doc.toString() === value) return;

    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: value },
      annotations: [externalValueUpdate.of(true), isolateHistory.of("full")],
    });
  }, [value]);

  React.useEffect(() => {
    const view = viewRef.current;
    if (!view) return;

    view.dispatch({
      effects: compartmentsRef.current.language.reconfigure(language),
    });
  }, [language]);

  React.useEffect(() => {
    const view = viewRef.current;
    if (!view) return;

    view.dispatch({
      effects: [
        compartmentsRef.current.editable.reconfigure(
          editableExtensions(readOnly),
        ),
        compartmentsRef.current.attributes.reconfigure(
          contentAttributes({
            ariaLabelledBy,
            languageName,
            readOnly,
            ariaInvalid,
          }),
        ),
        compartmentsRef.current.placeholder.reconfigure(
          placeholderExtension(placeholder),
        ),
      ],
    });
  }, [ariaInvalid, ariaLabelledBy, languageName, placeholder, readOnly]);

  function runHistoryCommand(command: typeof undo) {
    const view = viewRef.current;
    if (!view) return;
    command(view);
  }

  return (
    <div
      className={cn(
        "code-editor flex min-w-0 flex-col overflow-hidden",
        className,
      )}
    >
      {historyControls && !readOnly ? (
        <div
          role="toolbar"
          aria-label={historyControls.label}
          className="bg-muted/25 flex shrink-0 justify-end gap-1 border-b px-2 py-1"
        >
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2"
            aria-label={historyControls.undo}
            disabled={!historyAvailability.undo}
            onClick={() => runHistoryCommand(undo)}
          >
            <Undo2 />
            <span className="hidden sm:inline">{historyControls.undo}</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2"
            aria-label={historyControls.redo}
            disabled={!historyAvailability.redo}
            onClick={() => runHistoryCommand(redo)}
          >
            <Redo2 />
            <span className="hidden sm:inline">{historyControls.redo}</span>
          </Button>
        </div>
      ) : null}
      <div ref={mountRef} className="min-h-0 flex-1" onKeyDown={onKeyDown} />
    </div>
  );
}
