import { describe, expect, it } from "vitest";

import { getTool, hasToolCapability } from "../registry";

describe("network-security registry entries", () => {
  it("registers Secret Scanner with value-free zero persistence", () => {
    const tool = getTool("secret-scanner")!;
    expect(tool).toMatchObject({
      category: "network-security",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["text", "file"],
      outputTypes: ["file"],
      capabilities: ["offline", "file-input", "file-output"],
      relatedTools: [
        "personal-data-scanner",
        "text-redactor",
        "env-inspector",
        "http-header-analyzer",
        "database-connection-inspector",
        "jose-inspector",
      ],
      workspace: { ports: [], persistence: "disabled" },
    });
    expect(hasToolCapability(tool, "history")).toBe(false);
  });

  it("registers Personal Data Scanner as candidate-only zero persistence", () => {
    const tool = getTool("personal-data-scanner")!;
    expect(tool).toMatchObject({
      category: "network-security",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["text", "file"],
      outputTypes: ["file"],
      capabilities: ["offline", "file-input", "file-output"],
      relatedTools: [
        "secret-scanner",
        "text-redactor",
        "ip-address-inspector",
        "regex-tester",
        "text-statistics",
      ],
      workspace: { ports: [], persistence: "disabled" },
    });
    expect(hasToolCapability(tool, "history")).toBe(false);
    expect(tool.description.en).toContain("format candidates");
  });

  it("registers Text Redactor with no reversible persistence or ports", () => {
    const tool = getTool("text-redactor")!;
    expect(tool).toMatchObject({
      category: "network-security",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["text", "file"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-input", "file-output"],
      relatedTools: [
        "secret-scanner",
        "personal-data-scanner",
        "env-inspector",
        "http-header-analyzer",
      ],
      workspace: { ports: [], persistence: "disabled" },
    });
    expect(hasToolCapability(tool, "history")).toBe(false);
  });

  it("registers the IP address inspector with personal local boundaries", () => {
    const tool = getTool("ip-address-inspector")!;
    expect(tool).toMatchObject({
      category: "network-security",
      sensitivity: "personal",
      executionMode: "local",
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "cidr-subnet-calculator",
        "ip-range-converter",
        "cidr-matcher",
        "network-calculator",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "ip address",
      }),
      expect.objectContaining({
        direction: "output",
        format: "ip address report",
      }),
    ]);
  });

  it("registers the CIDR subnet calculator with personal text boundaries", () => {
    const tool = getTool("cidr-subnet-calculator")!;
    expect(tool).toMatchObject({
      category: "network-security",
      sensitivity: "personal",
      executionMode: "local",
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "ip-address-inspector",
        "ip-range-converter",
        "cidr-matcher",
        "network-calculator",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "cidr network",
      }),
      expect.objectContaining({
        direction: "output",
        format: "cidr subnet report",
      }),
    ]);
  });

  it("registers the IP range converter with personal text boundaries", () => {
    const tool = getTool("ip-range-converter")!;
    expect(tool).toMatchObject({
      category: "network-security",
      sensitivity: "personal",
      executionMode: "local",
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "cidr-subnet-calculator",
        "ip-address-inspector",
        "cidr-matcher",
        "network-calculator",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "ip range or cidr",
      }),
      expect.objectContaining({
        direction: "output",
        format: "ip range conversion report",
      }),
    ]);
  });

  it("registers the CIDR matcher with personal text boundaries", () => {
    const tool = getTool("cidr-matcher")!;
    expect(tool).toMatchObject({
      category: "network-security",
      sensitivity: "personal",
      executionMode: "local",
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "cidr-subnet-calculator",
        "ip-range-converter",
        "ip-address-inspector",
        "network-calculator",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "ip addresses cidr or range",
      }),
      expect.objectContaining({
        direction: "output",
        format: "cidr matcher report",
      }),
    ]);
  });
});
