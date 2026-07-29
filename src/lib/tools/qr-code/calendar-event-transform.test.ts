import { describe, expect, it, vi } from "vitest";

import type { CalendarEventQrGenerationInput } from "./calendar-event-types";
import {
  escapeIcalendarText,
  foldIcalendarLine,
  generateCalendarEventQrCode,
  serializeCalendarEvent,
} from "./calendar-event-transform";
import { defaultQrCodeOptions } from "./transform";
import type { QrCodeRenderer } from "./types";

function input(
  overrides: Partial<CalendarEventQrGenerationInput> = {},
): CalendarEventQrGenerationInput {
  return {
    version: 1,
    title: "Architecture review",
    timing: {
      kind: "timed",
      startLocalDateTime: "2026-07-29T09:30",
      endLocalDateTime: "2026-07-29T10:45:30",
      timeZone: "Asia/Shanghai",
    },
    location: "Room 2",
    description: "Review the next release.",
    url: "https://example.com/events/review",
    ...defaultQrCodeOptions,
    ...overrides,
  };
}

function renderer(): QrCodeRenderer & {
  inspect: ReturnType<typeof vi.fn>;
  renderSvg: ReturnType<typeof vi.fn>;
  renderPngDataUrl: ReturnType<typeof vi.fn>;
} {
  return {
    inspect: vi.fn(() => ({ version: 9, moduleCount: 53 })),
    renderSvg: vi.fn(async () => "<svg>calendar</svg>"),
    renderPngDataUrl: vi.fn(async () => "data:image/png;base64,Y2FsZW5kYXI="),
  };
}

describe("Calendar Event QR iCalendar payloads", () => {
  it("serializes a timed event with a named IANA time zone", () => {
    expect(serializeCalendarEvent(input())).toEqual({
      ok: true,
      value: [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//IT Tools//Calendar Event QR Generator//EN",
        "BEGIN:VEVENT",
        "DTSTART;TZID=Asia/Shanghai:20260729T093000",
        "DTEND;TZID=Asia/Shanghai:20260729T104530",
        "SUMMARY:Architecture review",
        "LOCATION:Room 2",
        "DESCRIPTION:Review the next release.",
        "URL:https://example.com/events/review",
        "END:VEVENT",
        "END:VCALENDAR",
        "",
      ].join("\r\n"),
    });
  });

  it("uses Z timestamps for UTC and omits empty optional fields", () => {
    expect(
      serializeCalendarEvent(
        input({
          timing: {
            kind: "timed",
            startLocalDateTime: "2026-07-29T01:00",
            endLocalDateTime: "2026-07-29T02:00",
            timeZone: "UTC",
          },
          location: " ",
          description: "",
          url: "",
        }),
      ),
    ).toEqual({
      ok: true,
      value:
        "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//IT Tools//Calendar Event QR Generator//EN\r\nBEGIN:VEVENT\r\nDTSTART:20260729T010000Z\r\nDTEND:20260729T020000Z\r\nSUMMARY:Architecture review\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n",
    });
  });

  it("converts inclusive single-day and multi-day ends to exclusive dates", () => {
    const single = serializeCalendarEvent(
      input({
        timing: {
          kind: "all-day",
          startDate: "2026-07-29",
          endDate: "2026-07-29",
        },
      }),
    );
    expect(single).toMatchObject({ ok: true });
    if (single.ok) {
      expect(single.value).toContain(
        "DTSTART;VALUE=DATE:20260729\r\nDTEND;VALUE=DATE:20260730",
      );
    }
    const multiple = serializeCalendarEvent(
      input({
        timing: {
          kind: "all-day",
          startDate: "2026-12-30",
          endDate: "2027-01-02",
        },
      }),
    );
    expect(multiple).toMatchObject({ ok: true });
    if (multiple.ok) {
      expect(multiple.value).toContain("DTEND;VALUE=DATE:20270103");
    }
  });

  it("escapes text and folds multibyte lines at UTF-8 boundaries", () => {
    expect(escapeIcalendarText(" 团队\\评审,\r\n上海;中国 ")).toBe(
      "团队\\\\评审\\,\\n上海\\;中国",
    );
    const line = `DESCRIPTION:${"界".repeat(30)}`;
    const folded = foldIcalendarLine(line);
    expect(
      folded
        .split("\r\n")
        .every((part) => new TextEncoder().encode(part).byteLength <= 75),
    ).toBe(true);
    expect(folded.replace(/\r\n /gu, "")).toBe(line);
  });

  it.each([
    [{ version: 2 }, "version", "UNSUPPORTED_VALUE"],
    [{ title: " " }, "title", "EMPTY_INPUT"],
    [{ url: "/relative" }, "url", "INVALID_INPUT"],
    [{ url: "mailto:team@example.com" }, "url", "INVALID_INPUT"],
    [
      {
        timing: {
          kind: "timed",
          startLocalDateTime: "bad",
          endLocalDateTime: "2026-07-29T10:00",
          timeZone: "UTC",
        },
      },
      "timing.startLocalDateTime",
      "INVALID_INPUT",
    ],
    [
      {
        timing: {
          kind: "timed",
          startLocalDateTime: "2026-07-29T10:00",
          endLocalDateTime: "2026-07-29T10:00",
          timeZone: "UTC",
        },
      },
      "timing.endLocalDateTime",
      "INVALID_INPUT",
    ],
    [
      {
        timing: {
          kind: "timed",
          startLocalDateTime: "2026-07-29T09:00",
          endLocalDateTime: "2026-07-29T10:00",
          timeZone: "Mars/Olympus",
        },
      },
      "timing.timeZone",
      "UNSUPPORTED_VALUE",
    ],
    [
      {
        timing: {
          kind: "all-day",
          startDate: "2026-07-30",
          endDate: "2026-07-29",
        },
      },
      "timing.endDate",
      "INVALID_INPUT",
    ],
    [
      {
        timing: {
          kind: "all-day",
          startDate: "9999-12-31",
          endDate: "9999-12-31",
        },
      },
      "timing.endDate",
      "LIMIT_EXCEEDED",
    ],
    [{ margin: 17 }, "margin", "INVALID_INPUT"],
  ])(
    "returns stable errors for invalid input %#",
    async (overrides, path, code) => {
      const result = await generateCalendarEventQrCode(
        input(overrides as Partial<CalendarEventQrGenerationInput>),
        renderer(),
      );
      expect(result).toMatchObject({ ok: false, error: { path, code } });
    },
  );

  it("rejects nonexistent and repeated local times without adjustment", async () => {
    const nonexistent = await generateCalendarEventQrCode(
      input({
        timing: {
          kind: "timed",
          startLocalDateTime: "2026-03-08T02:30",
          endLocalDateTime: "2026-03-08T04:00",
          timeZone: "America/New_York",
        },
      }),
      renderer(),
    );
    expect(nonexistent).toMatchObject({
      ok: false,
      error: { path: "timing.startLocalDateTime", code: "INVALID_INPUT" },
    });
    const repeated = await generateCalendarEventQrCode(
      input({
        timing: {
          kind: "timed",
          startLocalDateTime: "2026-11-01T01:30",
          endLocalDateTime: "2026-11-01T03:00",
          timeZone: "America/New_York",
        },
      }),
      renderer(),
    );
    expect(repeated).toMatchObject({
      ok: false,
      error: { path: "timing.startLocalDateTime", code: "INVALID_INPUT" },
    });
  });

  it("normalizes input, renders the payload, and maps capacity failures", async () => {
    const adapter = renderer();
    const result = await generateCalendarEventQrCode(
      input({ title: "  Architecture review  " }),
      adapter,
    );
    expect(result).toMatchObject({
      ok: true,
      value: {
        input: { title: "Architecture review" },
        qrCode: { qrVersion: 9, moduleCount: 53 },
      },
    });
    expect(adapter.renderSvg).toHaveBeenCalledWith(
      expect.stringContaining("VERSION:2.0\r\n"),
      expect.objectContaining({ errorCorrectionLevel: "M", scale: 8 }),
    );

    adapter.inspect.mockImplementation(() => {
      throw new Error("too large");
    });
    await expect(
      generateCalendarEventQrCode(input(), adapter),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "payload" },
    });
  });

  it("preserves renderer failures as output errors", async () => {
    const adapter = renderer();
    adapter.renderPngDataUrl.mockRejectedValue(new Error("render failed"));
    await expect(
      generateCalendarEventQrCode(input(), adapter),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "output" },
    });
  });
});
