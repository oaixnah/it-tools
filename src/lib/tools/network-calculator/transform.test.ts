import { describe, expect, it } from "vitest";

import {
  calculateNetwork,
  maximumNetworkDecimalExponent,
  maximumNetworkInputLength,
  networkResultSignificantDigits,
  networkUnitCatalog,
} from "./transform";
import type {
  NetworkCalculatorRequest,
  NetworkCalculatorResult,
} from "./types";

function calculate(request: NetworkCalculatorRequest): NetworkCalculatorResult {
  const result = calculateNetwork(request);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("network unit catalog", () => {
  it("publishes stable SI, IEC, bandwidth, and duration units", () => {
    expect(networkUnitCatalog.dataSize.map(({ symbol }) => symbol)).toEqual([
      "bit",
      "B",
      "kB",
      "MB",
      "GB",
      "TB",
      "KiB",
      "MiB",
      "GiB",
      "TiB",
    ]);
    expect(networkUnitCatalog.bandwidth.map(({ symbol }) => symbol)).toEqual([
      "bit/s",
      "kbit/s",
      "Mbit/s",
      "Gbit/s",
      "Tbit/s",
    ]);
    expect(networkUnitCatalog.duration.map(({ symbol }) => symbol)).toEqual([
      "ms",
      "s",
      "min",
      "h",
      "day",
      "week",
    ]);
  });

  it("separates SI and IEC factors and preserves eight bits per byte", () => {
    expect(
      calculate({
        mode: "bandwidth",
        dataSize: "1",
        dataSizeUnit: "byte",
        duration: "1",
        durationUnit: "second",
        bandwidthUnit: "bit-per-second",
      }),
    ).toMatchObject({ bandwidth: "8" });
    expect(
      calculate({
        mode: "storage",
        bandwidth: "8192",
        bandwidthUnit: "bit-per-second",
        duration: "1",
        durationUnit: "second",
        dataSizeUnit: "kibibyte",
      }),
    ).toMatchObject({ dataSize: "1" });
    expect(
      calculate({
        mode: "storage",
        bandwidth: "8000",
        bandwidthUnit: "bit-per-second",
        duration: "1",
        durationUnit: "second",
        dataSizeUnit: "kilobyte",
      }),
    ).toMatchObject({ dataSize: "1" });
  });
});

describe("bandwidth and download-time calculations", () => {
  it("calculates one gigabyte over eight seconds as one gigabit per second", () => {
    expect(
      calculate({
        mode: "bandwidth",
        dataSize: "1",
        dataSizeUnit: "gigabyte",
        duration: "8",
        durationUnit: "second",
        bandwidthUnit: "gigabit-per-second",
      }),
    ).toEqual({
      mode: "bandwidth",
      bandwidth: "1",
      bandwidthUnit: "gigabit-per-second",
    });
  });

  it("calculates one gibibyte over a 100 megabit link", () => {
    expect(
      calculate({
        mode: "download-time",
        dataSize: "1",
        dataSizeUnit: "gibibyte",
        bandwidth: "100",
        bandwidthUnit: "megabit-per-second",
        durationUnit: "second",
      }),
    ).toEqual({
      mode: "download-time",
      duration: "85.89934592",
      durationUnit: "second",
    });
  });

  it("keeps bandwidth and download time inverse across mixed units", () => {
    const bandwidth = calculate({
      mode: "bandwidth",
      dataSize: "2.5",
      dataSizeUnit: "gibibyte",
      duration: "4",
      durationUnit: "minute",
      bandwidthUnit: "megabit-per-second",
    });
    expect(bandwidth).toMatchObject({ bandwidth: "89.4784853333" });
    if (bandwidth.mode !== "bandwidth") throw new Error("Unexpected mode.");
    expect(
      calculate({
        mode: "download-time",
        dataSize: "2.5",
        dataSizeUnit: "gibibyte",
        bandwidth: bandwidth.bandwidth,
        bandwidthUnit: "megabit-per-second",
        durationUnit: "minute",
      }),
    ).toMatchObject({ duration: "4" });
  });
});

describe("storage calculations", () => {
  it("calculates 25 megabits per second over 24 hours as 270 gigabytes", () => {
    expect(
      calculate({
        mode: "storage",
        bandwidth: "25",
        bandwidthUnit: "megabit-per-second",
        duration: "24",
        durationUnit: "hour",
        dataSizeUnit: "gigabyte",
      }),
    ).toEqual({
      mode: "storage",
      dataSize: "270",
      dataSizeUnit: "gigabyte",
    });
  });

  it.each([
    ["0", "24"],
    ["25", "0"],
  ])("allows zero multiplication operand %s × %s", (bandwidth, duration) => {
    expect(
      calculate({
        mode: "storage",
        bandwidth,
        bandwidthUnit: "megabit-per-second",
        duration,
        durationUnit: "hour",
        dataSizeUnit: "gigabyte",
      }),
    ).toMatchObject({ dataSize: "0" });
  });
});

describe("SLA calculations", () => {
  it("returns uptime and downtime for 99.99 percent over thirty days", () => {
    expect(
      calculate({
        mode: "sla",
        availabilityPercentage: "99.99",
        period: "30",
        periodUnit: "day",
        durationUnit: "minute",
      }),
    ).toEqual({
      mode: "sla",
      requiredUptime: "43195.68",
      allowedDowntime: "4.32",
      durationUnit: "minute",
    });
  });

  it.each([
    ["100", "1440", "0"],
    ["0", "0", "1440"],
  ])(
    "supports the %s percent boundary",
    (availabilityPercentage, requiredUptime, allowedDowntime) => {
      expect(
        calculate({
          mode: "sla",
          availabilityPercentage,
          period: "1",
          periodUnit: "day",
          durationUnit: "minute",
        }),
      ).toMatchObject({ requiredUptime, allowedDowntime });
    },
  );
});

describe("decimal parsing and formatting", () => {
  const bandwidth = (dataSize: string) =>
    calculate({
      mode: "bandwidth",
      dataSize,
      dataSizeUnit: "bit",
      duration: "1",
      durationUnit: "second",
      bandwidthUnit: "bit-per-second",
    });

  it("accepts exponent syntax, leading decimals, and surrounding whitespace", () => {
    expect(bandwidth("  +1.25e3  ")).toMatchObject({ bandwidth: "1250" });
    expect(bandwidth(".125")).toMatchObject({ bandwidth: "0.125" });
  });

  it("formats with twelve significant digits and stable thresholds", () => {
    expect(networkResultSignificantDigits).toBe(12);
    expect(bandwidth("1.234567890125")).toMatchObject({
      bandwidth: "1.23456789013",
    });
    expect(bandwidth("0.000001")).toMatchObject({ bandwidth: "0.000001" });
    expect(bandwidth("0.0000001")).toMatchObject({ bandwidth: "1e-7" });
    expect(bandwidth("1000000000000")).toMatchObject({
      bandwidth: "1e+12",
    });
  });

  it("normalizes signed zero and accepts the input-length boundary", () => {
    expect(bandwidth("-0.0")).toMatchObject({ bandwidth: "0" });
    const value = `1${"0".repeat(maximumNetworkInputLength - 1)}`;
    expect(value).toHaveLength(maximumNetworkInputLength);
    expect(bandwidth(value)).toMatchObject({ bandwidth: "1e+127" });
  });
});

describe("strict validation", () => {
  const bandwidthRequest = {
    mode: "bandwidth",
    dataSize: "1",
    dataSizeUnit: "gigabyte",
    duration: "8",
    durationUnit: "second",
    bandwidthUnit: "gigabit-per-second",
  } as const;

  it.each(["", " ", "NaN", "Infinity", "1,000", "0x10", "1.2.3"])(
    "rejects malformed input %j",
    (dataSize) => {
      expect(calculateNetwork({ ...bandwidthRequest, dataSize })).toMatchObject(
        {
          ok: false,
          error: {
            code: dataSize.trim() ? "INVALID_INPUT" : "EMPTY_INPUT",
            path: "dataSize",
          },
        },
      );
    },
  );

  it("rejects negative values and zero divisors at exact paths", () => {
    expect(
      calculateNetwork({ ...bandwidthRequest, dataSize: "-1" }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "dataSize" },
    });
    expect(
      calculateNetwork({ ...bandwidthRequest, duration: "-0" }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "duration" },
    });
    expect(
      calculateNetwork({
        mode: "download-time",
        dataSize: "1",
        dataSizeUnit: "gigabyte",
        bandwidth: "0",
        bandwidthUnit: "megabit-per-second",
        durationUnit: "second",
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "bandwidth" },
    });
  });

  it("rejects invalid SLA values and periods", () => {
    const request = {
      mode: "sla",
      availabilityPercentage: "99.9",
      period: "30",
      periodUnit: "day",
      durationUnit: "minute",
    } as const;
    expect(
      calculateNetwork({ ...request, availabilityPercentage: "100.01" }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "availabilityPercentage" },
    });
    expect(
      calculateNetwork({ ...request, availabilityPercentage: "-0.01" }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "availabilityPercentage" },
    });
    expect(calculateNetwork({ ...request, period: "0" })).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "period" },
    });
  });

  it("rejects excessive input length and decimal exponents", () => {
    expect(
      calculateNetwork({
        ...bandwidthRequest,
        dataSize: "1".repeat(maximumNetworkInputLength + 1),
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "dataSize" },
    });
    expect(maximumNetworkDecimalExponent).toBe(1000);
    expect(
      calculateNetwork({ ...bandwidthRequest, dataSize: "1e1001" }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "dataSize" },
    });
    expect(
      calculateNetwork({ ...bandwidthRequest, dataSize: "1e-1001" }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "dataSize" },
    });
  });

  it("rejects unknown modes and units at exact paths", () => {
    expect(
      calculateNetwork({
        ...bandwidthRequest,
        dataSizeUnit: "petabyte",
      } as unknown as NetworkCalculatorRequest),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE", path: "dataSizeUnit" },
    });
    expect(
      calculateNetwork({
        ...bandwidthRequest,
        bandwidthUnit: "byte-per-second",
      } as unknown as NetworkCalculatorRequest),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE", path: "bandwidthUnit" },
    });
    expect(
      calculateNetwork({
        mode: "unknown",
      } as unknown as NetworkCalculatorRequest),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE", path: "mode" },
    });
    expect(
      calculateNetwork(null as unknown as NetworkCalculatorRequest),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "request" },
    });
  });
});
