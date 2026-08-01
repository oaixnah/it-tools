import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  ArchiveCreationRequest,
  CreatedArchive,
} from "@/lib/tools/archive-workflows/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { ArchiveCreator } from "./archive-creator";

const hooks = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  createObjectUrl: vi.fn(() => "blob:archive"),
  revokeObjectUrl: vi.fn(),
  click: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: hooks.toastSuccess, error: vi.fn() },
}));

function createdArchive(): CreatedArchive {
  return {
    schemaVersion: 1,
    format: "tar-gzip",
    blob: new Blob(["archive"], { type: "application/gzip" }),
    fileName: "archive.tar.gz",
    mimeType: "application/gzip",
    entryCount: 2,
    inputBytes: 9,
    outputBytes: 7,
    entries: [
      { path: "a.txt", bytes: 5 },
      { path: "docs/b.txt", bytes: 4 },
    ],
  };
}

beforeEach(() => {
  hooks.toastSuccess.mockClear();
  hooks.createObjectUrl.mockClear();
  hooks.revokeObjectUrl.mockClear();
  hooks.click.mockClear();
  vi.stubGlobal("URL", {
    ...URL,
    createObjectURL: hooks.createObjectUrl,
    revokeObjectURL: hooks.revokeObjectUrl,
  });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
    hooks.click,
  );
});

describe("ArchiveCreator", () => {
  it("adds files, edits paths, creates TAR.GZ, and downloads the fixed artifact", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({
      ok: true as const,
      value: createdArchive(),
    }));
    render(
      <ArchiveCreator
        locale="en"
        executor={
          { execute } as ToolExecutor<ArchiveCreationRequest, CreatedArchive>
        }
      />,
    );
    const first = new File(["alpha"], "a.txt", { type: "text/plain" });
    const second = new File(["beta"], "b.txt", { type: "text/plain" });

    await user.upload(screen.getByLabelText("Add files"), [first, second]);
    await user.clear(screen.getByLabelText("Archive path: b.txt"));
    await user.type(screen.getByLabelText("Archive path: b.txt"), "docs/b.txt");
    await user.click(screen.getByRole("button", { name: "TAR.GZ" }));
    await user.click(screen.getByRole("button", { name: "Create archive" }));

    expect(execute).toHaveBeenCalledWith(
      {
        task: "archive-create",
        format: "tar-gzip",
        files: [
          { file: first, path: "a.txt" },
          { file: second, path: "docs/b.txt" },
        ],
      },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(screen.getByText("archive.tar.gz")).toBeVisible();
    expect(screen.getByText("7 bytes")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Download archive" }));
    expect(hooks.createObjectUrl).toHaveBeenCalledWith(expect.any(Blob));
    expect(hooks.click).toHaveBeenCalledOnce();
    expect(hooks.revokeObjectUrl).toHaveBeenCalledWith("blob:archive");
    expect(hooks.toastSuccess).toHaveBeenCalledWith("Download started");
  });

  it("removes and clears files without persistence", async () => {
    const user = userEvent.setup();
    render(
      <ArchiveCreator
        locale="en"
        executor={
          {
            execute: vi.fn(),
          } as unknown as ToolExecutor<ArchiveCreationRequest, CreatedArchive>
        }
      />,
    );
    await user.upload(
      screen.getByLabelText("Add files"),
      new File(["x"], "private.txt"),
    );
    await user.click(
      screen.getByRole("button", { name: "Remove: private.txt" }),
    );
    expect(screen.getByText("Add at least one file.")).toBeVisible();
    await user.upload(
      screen.getByLabelText("Add files"),
      new File(["x"], "again.txt"),
    );
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByText("Add at least one file.")).toBeVisible();
  });

  it("cancels in-flight work and localizes path errors", async () => {
    const user = userEvent.setup();
    let signal: AbortSignal | undefined;
    const pending = {
      execute: vi.fn(
        (
          _request: ArchiveCreationRequest,
          options?: { signal?: AbortSignal },
        ) =>
          new Promise<never>(() => {
            signal = options?.signal;
          }),
      ),
    } as ToolExecutor<ArchiveCreationRequest, CreatedArchive>;
    const view = render(<ArchiveCreator locale="zh" executor={pending} />);
    await user.upload(
      screen.getByLabelText("添加文件"),
      new File(["x"], "x.txt"),
    );
    await user.click(screen.getByRole("button", { name: "创建归档" }));
    await user.click(screen.getByRole("button", { name: "取消" }));
    expect(signal?.aborted).toBe(true);

    view.rerender(
      <ArchiveCreator
        locale="zh"
        executor={
          {
            execute: vi.fn(async () => ({
              ok: false as const,
              error: {
                code: "INVALID_INPUT" as const,
                message: "unsafe path",
                path: "files.0.path",
              },
            })),
          } as ToolExecutor<ArchiveCreationRequest, CreatedArchive>
        }
      />,
    );
    await user.click(screen.getByRole("button", { name: "创建归档" }));
    expect(screen.getByRole("alert")).toHaveTextContent("归档路径必须唯一");
  });
});
