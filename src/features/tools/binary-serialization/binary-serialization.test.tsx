import { render, screen, waitFor } from "@testing-library/react";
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
    await user.type(screen.getByLabelText("HEX input"), "81a16101");
    await user.click(screen.getByRole("button", { name: "Decode" }));
    await waitFor(() =>
      expect(
        screen.getByLabelText<HTMLInputElement>("Serialization output").value,
      ).toContain('"a": 1'),
    );

    await user.click(screen.getByRole("button", { name: "CBOR" }));
    await user.clear(screen.getByLabelText("HEX input"));
    await user.type(screen.getByLabelText("HEX input"), "a1616101");
    await user.click(screen.getByRole("button", { name: "Decode" }));
    await waitFor(() =>
      expect(
        screen.getByLabelText<HTMLInputElement>("Serialization output").value,
      ).toContain('"a": 1'),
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
