import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { TextToolRequest } from "@/lib/tools/text/types";
import { useTextToolExecution } from "./text-tool-shared";

describe("useTextToolExecution", () => {
  it("settles with an error when the executor rejects", async () => {
    const executor = {
      execute: vi.fn().mockRejectedValue(new Error("worker failed")),
    };
    const request: TextToolRequest = {
      kind: "statistics",
      text: "Ada",
      locale: "en",
    };

    const { result } = renderHook(() =>
      useTextToolExecution(request, "en", executor as never),
    );

    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.processing).toBe(false);
    expect(result.current.result).toBeNull();
  });
});
