import { fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";

import type { FileBatchSnapshot } from "@/lib/tools/file-batch/types";
import {
  FileBatchControlGroup,
  FileBatchDropZone,
  FileBatchFilePicker,
  FileBatchPreview,
  FileBatchProgressMeter,
  FileBatchResultItem,
  FileBatchSelectedFileList,
  FileBatchSelectionSummary,
  FileBatchValidationHint,
} from "./slots";

function makeFile(name: string, size = 5): File {
  return new File([new Uint8Array(size)], name, { type: "text/plain" });
}

const snapshot: FileBatchSnapshot = {
  schemaVersion: 1,
  id: "batch-1",
  status: "running",
  disposed: false,
  concurrency: 2,
  limits: {
    maximumItems: 100,
    maximumInputBytesPerItem: 25,
    maximumInputBytesTotal: 100,
    maximumOutputBytesPerItem: 25,
    maximumRetainedOutputBytes: 100,
  },
  items: [],
  summary: {
    queued: 0,
    running: 1,
    succeeded: 1,
    failed: 0,
    cancelled: 0,
    settled: 1,
    total: 2,
    inputBytes: 10,
    retainedOutputBytes: 5,
    progress: 0.5,
  },
};

describe("file batch workbench slots", () => {
  it("forwards dropped files from the drop zone", () => {
    const onFiles = vi.fn();
    render(
      <FileBatchDropZone className="drop-zone" onFiles={onFiles}>
        <span>Drop here</span>
      </FileBatchDropZone>,
    );
    const zone = screen.getByText("Drop here").parentElement!;
    const file = makeFile("one.txt");
    fireEvent.drop(zone, {
      dataTransfer: { types: ["Files"], files: [file] },
    });
    expect(onFiles).toHaveBeenCalledWith([file]);
  });

  it("switches picker labels and forwards button clicks to the input", () => {
    const inputRef = React.createRef<HTMLInputElement>();
    const onChange = vi.fn();
    const { rerender } = render(
      <FileBatchFilePicker
        inputRef={inputRef}
        accept="image/png"
        ariaLabel="Choose files"
        chooseLabel="Choose"
        replaceLabel="Replace"
        hasSelection={false}
        onChange={onChange}
      />,
    );
    const input = screen.getByLabelText("Choose files") as HTMLInputElement;
    expect(input.className).toBe("sr-only");
    expect(input.multiple).toBe(true);
    expect(input.accept).toBe("image/png");
    const click = vi.spyOn(input, "click").mockImplementation(() => undefined);
    fireEvent.click(screen.getByRole("button", { name: "Choose" }));
    expect(click).toHaveBeenCalledOnce();

    rerender(
      <FileBatchFilePicker
        inputRef={inputRef}
        accept="image/png"
        ariaLabel="Choose files"
        chooseLabel="Choose"
        replaceLabel="Replace"
        hasSelection
        disabled
        onChange={onChange}
      />,
    );
    expect(screen.getByRole("button", { name: "Replace" })).toBeDisabled();
  });

  it("renders selection summaries, file rows, and removal handlers", () => {
    const onRemove = vi.fn();
    render(
      <>
        <FileBatchSelectionSummary
          selectedLabel="2 files"
          badgeLabels={["2 concurrent", "local"]}
        />
        <FileBatchSelectedFileList
          ariaLabel="Selected files"
          className="file-list"
          files={[makeFile("a.txt", 100), makeFile("b.txt", 5)]}
          number={new Intl.NumberFormat("en")}
          onRemove={onRemove}
          removeLabel={(name) => `Remove ${name}`}
          running={false}
        />
      </>,
    );
    expect(screen.getByText("2 files")).toBeInTheDocument();
    expect(screen.getByText("2 concurrent")).toBeInTheDocument();
    expect(screen.getByText("100 bytes")).toBeInTheDocument();
    const list = screen.getByRole("list", { name: "Selected files" });
    expect(list).toHaveClass("file-list");
    fireEvent.click(screen.getByRole("button", { name: "Remove b.txt" }));
    expect(onRemove).toHaveBeenCalledWith(1);
  });

  it("renders previews, progress, controls, result items, and validation hints", () => {
    const { rerender } = render(
      <FileBatchPreview src={null} alt="Input preview" />,
    );
    expect(screen.queryByAltText("Input preview")).not.toBeInTheDocument();
    rerender(<FileBatchPreview src="blob:local-preview" alt="Input preview" />);
    expect(screen.getByAltText("Input preview")).toHaveAttribute(
      "src",
      "blob:local-preview",
    );

    rerender(
      <>
        <FileBatchProgressMeter
          snapshot={snapshot}
          progressLabel="Progress"
          summaryLabel="1 succeeded"
          progressPercent={50}
        />
        <FileBatchControlGroup className="controls">
          <button type="button">Go</button>
        </FileBatchControlGroup>
        <ul>
          <FileBatchResultItem className="result-row">Row</FileBatchResultItem>
        </ul>
      </>,
    );
    expect(screen.getByText("Progress: 50%")).toBeInTheDocument();
    expect(screen.getByText("1 succeeded")).toBeInTheDocument();
    expect(
      screen.getByRole("progressbar", { name: "Progress" }),
    ).toHaveAttribute("value", "0.5");
    expect(
      screen.getByRole("button", { name: "Go" }).parentElement,
    ).toHaveClass("controls");
    expect(screen.getByRole("listitem")).toHaveClass("result-row");
  });

  it("hides empty validation hints and shows errors when present", () => {
    const { container, rerender } = render(
      <FileBatchValidationHint message={null} />,
    );
    expect(container.firstChild).toBeNull();
    rerender(
      <FileBatchValidationHint
        variant="compact"
        className="mt-3"
        message="Selection failed"
      />,
    );
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Selection failed");
    expect(alert).toHaveClass("mt-3");
  });
});
