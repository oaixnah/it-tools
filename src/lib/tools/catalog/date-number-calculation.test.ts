import { describe, expect, it } from "vitest";

import { getTool, toolCategories } from "../registry";

describe("date-number-calculation registry entries", () => {
  it("registers number representation conversion with explicit workspace ports", () => {
    const tool = getTool("number-base-converter")!;

    expect(tool).toMatchObject({
      category: "date-number-calculation",
      sensitivity: "normal",
      inputTypes: ["text"],
      outputTypes: ["text"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: ["base-encoder", "binary-serialization"],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        format: "number text",
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "number representation report",
      }),
    ]);
  });

  it("registers unit conversion with explicit workspace ports", () => {
    const tool = getTool("unit-converter")!;

    expect(tool).toMatchObject({
      category: "date-number-calculation",
      sensitivity: "normal",
      inputTypes: ["text"],
      outputTypes: ["text"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: ["number-base-converter"],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        format: "decimal value",
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "unit conversion report",
      }),
    ]);
  });

  it("registers math calculations with explicit workspace ports", () => {
    const tool = getTool("math-calculator")!;

    expect(tool).toMatchObject({
      category: "date-number-calculation",
      sensitivity: "normal",
      inputTypes: ["text"],
      outputTypes: ["text"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: ["number-base-converter", "unit-converter"],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        format: "numeric values",
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "math calculation report",
      }),
    ]);
  });

  it("registers network calculations with explicit workspace ports", () => {
    const tool = getTool("network-calculator")!;

    expect(tool).toMatchObject({
      category: "date-number-calculation",
      sensitivity: "normal",
      inputTypes: ["text"],
      outputTypes: ["text"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: ["unit-converter", "math-calculator"],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        format: "network calculation values",
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "network calculation report",
      }),
    ]);
  });

  it("registers Unix permission conversion with explicit workspace ports", () => {
    const tool = getTool("unix-permissions")!;

    expect(tool).toMatchObject({
      category: "date-number-calculation",
      sensitivity: "normal",
      inputTypes: ["text"],
      outputTypes: ["text"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: ["number-base-converter", "base-encoder"],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        format: "unix permission mode",
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "unix permission report",
      }),
    ]);
  });

  it("registers SemVer evaluation with explicit workspace ports", () => {
    const tool = getTool("semver")!;

    expect(tool).toMatchObject({
      category: "date-number-calculation",
      sensitivity: "normal",
      inputTypes: ["text"],
      outputTypes: ["text"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: ["unix-permissions", "number-base-converter"],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        format: "semantic version",
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "semantic version report",
      }),
    ]);
  });

  it("registers Cron previews with explicit workspace ports", () => {
    const tool = getTool("cron")!;

    expect(tool).toMatchObject({
      category: "date-number-calculation",
      sensitivity: "normal",
      inputTypes: ["text"],
      outputTypes: ["text"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: ["semver", "time-zone-converter"],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        format: "cron expression",
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "cron preview report",
      }),
    ]);
  });

  it("registers Unix time conversion in the date and number category", () => {
    const tool = getTool("unix-time-converter")!;

    expect(toolCategories["date-number-calculation"].name).toEqual({
      zh: "日期、数字与计算",
      en: "Date, numbers & calculations",
    });
    expect(toolCategories["web-api"].name).toEqual({
      zh: "Web 与 API",
      en: "Web & API",
    });
    expect(toolCategories["network-security"].name).toEqual({
      zh: "网络、域名与安全",
      en: "Network, domains & security",
    });
    expect(toolCategories["database-devops"].name).toEqual({
      zh: "数据库与 DevOps",
      en: "Database & DevOps",
    });
    expect(tool).toMatchObject({
      category: "date-number-calculation",
      sensitivity: "normal",
      inputTypes: ["text"],
      outputTypes: ["text"],
      capabilities: ["offline", "file-output", "history"],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        format: "time value",
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "normalized time report",
      }),
    ]);
  });

  it("registers time zone conversion with explicit workspace ports", () => {
    const tool = getTool("time-zone-converter")!;

    expect(tool).toMatchObject({
      category: "date-number-calculation",
      sensitivity: "normal",
      inputTypes: ["text"],
      outputTypes: ["text"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: expect.arrayContaining(["unix-time-converter"]),
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        format: "local date-time",
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "time zone conversion report",
      }),
    ]);
  });

  it("registers date difference and age with explicit workspace ports", () => {
    const tool = getTool("date-difference")!;

    expect(tool).toMatchObject({
      category: "date-number-calculation",
      sensitivity: "normal",
      inputTypes: ["text"],
      outputTypes: ["text"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: expect.arrayContaining([
        "unix-time-converter",
        "time-zone-converter",
      ]),
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        format: "calendar date",
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "date calculation report",
      }),
    ]);
  });

  it("registers countdown with explicit workspace ports", () => {
    const tool = getTool("countdown")!;

    expect(tool).toMatchObject({
      category: "date-number-calculation",
      sensitivity: "normal",
      inputTypes: ["text"],
      outputTypes: ["text"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: expect.arrayContaining([
        "unix-time-converter",
        "time-zone-converter",
        "date-difference",
      ]),
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        format: "local date-time",
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "countdown report",
      }),
    ]);
  });

  it("registers business day calculation with explicit workspace ports", () => {
    const tool = getTool("business-day")!;

    expect(tool).toMatchObject({
      category: "date-number-calculation",
      sensitivity: "normal",
      inputTypes: ["text"],
      outputTypes: ["text"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: expect.arrayContaining([
        "date-difference",
        "unix-time-converter",
      ]),
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        format: "calendar date",
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "business day report",
      }),
    ]);
  });
});
